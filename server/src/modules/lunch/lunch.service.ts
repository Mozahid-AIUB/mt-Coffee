
import {
    BadRequestException,
    ConflictException,
    Injectable,
    Logger,
    NotFoundException
  } from '@nestjs/common';

  import { PrismaService } from '../../database/prisma.service';
  import { PushService } from '../push/push.service';
  import { CreateMenuDto } from './dto/create-menu.dto';
  import { UpdateMenuDto } from './dto/update-menu.dto';
  import { CheckinDto } from './dto/checkin.dto';

  // Check-in closes at 10:00 PM Bangladesh time the evening before lunch,
  // unless the admin sets another time on the menu.
  const DEFAULT_CUTOFF_TIME = '22:30';

  // How far ahead a menu may be published
  const MENU_HORIZON_DAYS = 14;

  @Injectable()
  export class LunchService {
    private readonly logger = new Logger(LunchService.name);

    constructor(
      private readonly prisma: PrismaService,
      private readonly pushService: PushService,
    ) {}

    /**
     * Turns a lunch date and an "HH:mm" wall-clock time into the instant
     * check-in closes: that time on the previous day, Bangladesh time.
     *
     * Bangladesh is UTC+6 all year with no daylight saving, so the fixed
     * +06:00 offset is safe here.
     */
    private resolveCutoff(date: string, cutoffTime?: string) {
      const time = cutoffTime ?? DEFAULT_CUTOFF_TIME;

      // The day before the lunch date, as YYYY-MM-DD
      const previousDay = new Date(`${date}T00:00:00.000Z`);
      previousDay.setUTCDate(previousDay.getUTCDate() - 1);

      const cutoffAt = new Date(
        `${previousDay.toISOString().slice(0, 10)}T${time}:00.000+06:00`,
      );

      if (Number.isNaN(cutoffAt.getTime())) {
        throw new BadRequestException('Invalid check-in cut-off time.');
      }

      return cutoffAt;
    }

    async createMenu(
      createMenuDto: CreateMenuDto,
      adminId: string,
    ) {
      const { date, dishes } = createMenuDto;

      // Validate the date format and calendar date.
      const lunchDate = new Date(`${date}T00:00:00.000Z`);

      if (
        Number.isNaN(lunchDate.getTime()) ||
        lunchDate.toISOString().slice(0, 10) !== date
      ) {
        throw new BadRequestException('Invalid lunch date.');
      }

      // Get today's date in Bangladesh time.
      const dhakaDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());

      if (date < dhakaDate) {
        throw new BadRequestException(
          'Lunch menus cannot be created for past dates.',
        );
      }

      // Far enough ahead to cover a holiday or a week off, close enough
      // that a mistyped year is refused rather than quietly published.
      const horizon = new Date(`${dhakaDate}T00:00:00.000Z`);
      horizon.setUTCDate(horizon.getUTCDate() + MENU_HORIZON_DAYS);

      if (date > horizon.toISOString().slice(0, 10)) {
        throw new BadRequestException(
          `Lunch menus can only be created up to ${MENU_HORIZON_DAYS} days ahead.`,
        );
      }

      // Check-in closes the evening before, at 10:00 PM Bangladesh time
      // unless the admin chose another time.
      const cutoffAt = this.resolveCutoff(
        date,
        createMenuDto.cutoffTime,
      );

      // Save the menu and dishes together.
      try {
        const menu = await this.prisma.lunchMenu.create({
          data: {
            date: lunchDate,
            cutoffAt,
            createdById: adminId,
            dishes: {
              create: dishes.map((dish) => ({
                name: dish.name.trim(),
                description: dish.description?.trim() || null,
              })),
            },
          },
          include: {
            dishes: true,
          },
        });

        // Let every employee know the menu is out.
        try {
          const dishNames = menu.dishes
            .map((dish) => dish.name)
            .join(', ');

          await this.pushService.notifyEmployees({
            title: `Lunch Menu for ${date}`,
            body: dishNames,
            data: {
              date,
            },
          });
        } catch {
          // Notification failure must not affect menu creation.
        }

        return {
          success: true,
          message: 'Lunch menu created successfully.',
          data: menu,
        };
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'P2002'
        ) {
          throw new ConflictException(
            'A lunch menu already exists for this date.',
          );
        }

        throw error;
      }
    }
    async updateMenu(
      menuId: string,
      updateMenuDto: UpdateMenuDto,
    ) {
      const { dishes, cutoffTime } = updateMenuDto;

      if (!dishes && !cutoffTime) {
        throw new BadRequestException(
          'Send dishes, a cut-off time, or both.',
        );
      }

      const menu = await this.prisma.lunchMenu.findUnique({
        where: { id: menuId },
        include: {
          _count: {
            select: { checkins: true },
          },
        },
      });

      if (!menu) {
        throw new NotFoundException('Lunch menu not found.');
      }

      // Replacing the dishes invalidates every check-in made against the old
      // ones, so they are cleared and the people affected are told. The
      // admin's decision stands either way: they are the one who knows the
      // kitchen ran out of fish.
      const clearsCheckins = Boolean(dishes) && menu._count.checkins > 0;

      const affectedUserIds = clearsCheckins
        ? (
            await this.prisma.lunchCheckin.findMany({
              where: { menuId },
              select: { userId: true },
            })
          ).map((c) => c.userId)
        : [];

      const cutoffAt = cutoffTime
        ? this.resolveCutoff(
            menu.date.toISOString().slice(0, 10),
            cutoffTime,
          )
        : undefined;

      // Replace the dishes in one transaction so a failure leaves nothing behind.
      const updatedMenu = await this.prisma.$transaction(async (transaction) => {
        if (dishes) {
          // Check-ins reference a dishId, so they go before the dishes do
          if (clearsCheckins) {
            await transaction.lunchCheckin.deleteMany({ where: { menuId } });
          }

          await transaction.lunchDish.deleteMany({
            where: { menuId },
          });
        }

        return transaction.lunchMenu.update({
          where: { id: menuId },
          data: {
            ...(cutoffAt && { cutoffAt }),
            ...(dishes && {
              dishes: {
                create: dishes.map((dish) => ({
                  name: dish.name.trim(),
                  description: dish.description?.trim() || null,
                })),
              },
            }),
          },
          include: {
            dishes: true,
          },
        });
      });

      if (clearsCheckins) {
        await this.notifyMenuChanged(
          affectedUserIds,
          menu.date,
          'The lunch menu has changed',
          'The dishes for tomorrow were updated. Please check in again to choose.',
        );
      }

      return {
        success: true,
        message: clearsCheckins
          ? `Lunch menu updated. ${affectedUserIds.length} check-in(s) were cleared and those employees have been notified.`
          : 'Lunch menu updated successfully.',
        data: updatedMenu,
      };
    }

    async deleteMenu(menuId: string) {
      const menu = await this.prisma.lunchMenu.findUnique({
        where: { id: menuId },
        include: {
          _count: {
            select: { checkins: true },
          },
        },
      });

      if (!menu) {
        throw new NotFoundException('Lunch menu not found.');
      }

      // Deleting the menu cancels lunch for that day, so any check-ins
      // against it are meaningless — they go with it, and the people who
      // made them are told rather than left to find out at lunchtime.
      const affectedUserIds = (
        await this.prisma.lunchCheckin.findMany({
          where: { menuId },
          select: { userId: true },
        })
      ).map((c) => c.userId);

      // Check-ins reference dishes, and dishes use onDelete: Restrict, so
      // the three deletes have to run in this order.
      await this.prisma.$transaction([
        this.prisma.lunchCheckin.deleteMany({
          where: { menuId },
        }),
        this.prisma.lunchDish.deleteMany({
          where: { menuId },
        }),
        this.prisma.lunchMenu.delete({
          where: { id: menuId },
        }),
      ]);

      if (affectedUserIds.length > 0) {
        await this.notifyMenuChanged(
          affectedUserIds,
          menu.date,
          'Lunch has been cancelled',
          'The lunch you checked in for has been cancelled.',
        );
      }

      return {
        success: true,
        message:
          affectedUserIds.length > 0
            ? `Lunch menu deleted. ${affectedUserIds.length} check-in(s) were cancelled and those employees have been notified.`
            : 'Lunch menu deleted successfully.',
        data: { id: menuId, cancelledCheckins: affectedUserIds.length },
      };
    }

    /**
     * Tells the people whose check-in an admin just invalidated.
     *
     * A failure here must not undo the change the admin made, so it is
     * logged rather than thrown: the menu is already saved by this point.
     */
    private async notifyMenuChanged(
      userIds: string[],
      date: Date,
      title: string,
      body: string,
    ) {
      if (userIds.length === 0) return;

      try {
        await this.pushService.notifyUsers(userIds, {
          title,
          body,
          data: { type: 'lunch-menu-changed' },
        });
      } catch (error) {
        this.logger.error(
          `Could not notify ${userIds.length} employee(s) about the menu for ` +
            `${date.toISOString().slice(0, 10)}.`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    async getNextLunchMenu(userId?: string) {
        // Get today's date in Bangladesh time.
        const dhakaDate = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Dhaka',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());

        // Tomorrow, whatever day it falls on: lunch is not restricted to
        // Sunday–Thursday, so skipping the weekend here would hide a menu
        // an admin published for it.
        const lunchDate = new Date(`${dhakaDate}T00:00:00.000Z`);
        lunchDate.setUTCDate(lunchDate.getUTCDate() + 1);

        // Find the menu for that day.
        const menu = await this.prisma.lunchMenu.findUnique({
          where: {
            date: lunchDate,
          },
          include: {
            dishes: {
              where: {
                isActive: true,
              },
              orderBy: {
                createdAt: 'asc',
              },
            },
            // The caller's own check-in, so the clients can show whether
            // they are already in. Without a userId this stays empty.
            checkins: userId
              ? {
                  where: { userId },
                  take: 1,
                }
              : false,
            // How many people are in altogether. The admin screens need it
            // to say up front that the dishes are locked, rather than
            // letting someone type a change and refusing it on save.
            _count: { select: { checkins: true } },
          },
        });

        if (!menu) {
          return {
            success: true,
            message: 'The next lunch menu has not been published yet.',
            data: null,
          };
        }

        // Hand back one myCheckin rather than the raw relation: the clients
        // only ask "am I in, and with which dish".
        const { checkins, _count, ...rest } = menu;

        return {
          success: true,
          message: 'Next lunch menu retrieved successfully.',
          data: {
            ...rest,
            myCheckin: checkins?.[0] ?? null,
            checkinCount: _count.checkins,
          },
        };
      }

  async checkIn(
    checkinDto: CheckinDto,
    userId: string,
  ) {
    const { menuId, dishId } = checkinDto;

    // Find the requested lunch menu.
    const menu = await this.prisma.lunchMenu.findUnique({
      where: {
        id: menuId,
      },
    });

    if (!menu) {
      throw new NotFoundException('Lunch menu not found.');
    }

    // Check whether the selection deadline has passed.
    if (new Date() >= menu.cutoffAt) {
      throw new BadRequestException(
        'The lunch selection deadline has passed.',
      );
    }

    // Verify that the selected dish belongs to this menu.
    const dish = await this.prisma.lunchDish.findFirst({
      where: {
        id: dishId,
        menuId,
        isActive: true,
      },
    });

    if (!dish) {
      throw new NotFoundException(
        'Selected dish not found or is unavailable.',
      );
    }

    // Create or update the employee's lunch selection.
    const checkin = await this.prisma.lunchCheckin.upsert({
      where: {
        userId_date: {
          userId,
          date: menu.date,
        },
      },
      create: {
        userId,
        menuId,
        date: menu.date,
        dishId,
        dishName: dish.name,
      },
      update: {
        menuId,
        dishId,
        dishName: dish.name,
        checkedInAt: new Date(),
      },
    });

    return {
      success: true,
      message: 'Lunch selection saved successfully.',
      data: checkin,
    };
  }
  async cancelCheckin(
    menuId: string,
    userId: string,
  ) {
    // Find the requested lunch menu.
    const menu = await this.prisma.lunchMenu.findUnique({
      where: {
        id: menuId,
      },
    });

    if (!menu) {
      throw new NotFoundException('Lunch menu not found.');
    }

    // Check whether the cancellation deadline has passed.
    if (new Date() >= menu.cutoffAt) {
      throw new BadRequestException(
        'The lunch cancellation deadline has passed.',
      );
    }

    // Find this employee's lunch selection for the menu date.
    const checkin = await this.prisma.lunchCheckin.findUnique({
      where: {
        userId_date: {
          userId,
          date: menu.date,
        },
      },
    });

    if (!checkin || checkin.menuId !== menuId) {
      throw new NotFoundException(
        'Your lunch selection was not found.',
      );
    }

    // Delete only this employee's lunch selection.
    await this.prisma.lunchCheckin.delete({
      where: {
        id: checkin.id,
      },
    });

    return {
      success: true,
      message: 'Lunch selection cancelled successfully.',
      data: null,
    };
  }
  async getLunchHistory(userId: string) {
    const checkins = await this.prisma.lunchCheckin.findMany({
      where: {
        userId,
      },
      orderBy: {
        date: 'desc',
      },
      select: {
        id: true,
        date: true,
        dishName: true,
        checkedInAt: true,
        menu: {
          select: {
            id: true,
          },
        },
      },
    });

    return {
      success: true,
      message: 'Lunch history retrieved successfully.',
      data: checkins,
    };
  }
  async getDailyLunchReport(date: string) {
    // Validate the date format and calendar date.
    const lunchDate = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(lunchDate.getTime()) ||
      lunchDate.toISOString().slice(0, 10) !== date
    ) {
      throw new BadRequestException('Invalid report date.');
    }

    // Retrieve all lunch selections for the requested date.
    const checkins = await this.prisma.lunchCheckin.findMany({
      where: {
        date: lunchDate,
      },
      include: {
        user: {
          select: {
            fullName: true,
            employeeId: true,
          },
        },
      },
      orderBy: {
        checkedInAt: 'asc',
      },
    });

    // The menu itself, so the report can say what was offered and not only
    // what was taken. A dish nobody chose still belongs in the report: it
    // is how the kitchen learns what to stop cooking.
    const menu = await this.prisma.lunchMenu.findUnique({
      where: { date: lunchDate },
      select: {
        dishes: {
          where: { isActive: true },
          select: { name: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    // Every dish on the menu starts at zero, then the check-ins are counted
    // on top. A dish that was removed after somebody chose it still shows,
    // because their check-in names it.
    const dishCounts = checkins.reduce(
      (counts, checkin) => {
        counts[checkin.dishName] = (counts[checkin.dishName] || 0) + 1;
        return counts;
      },
      Object.fromEntries(
        (menu?.dishes ?? []).map((dish) => [dish.name, 0]),
      ) as Record<string, number>,
    );

    return {
      success: true,
      message: 'Daily lunch report retrieved successfully.',
      data: {
        date,
        totalSelections: checkins.length,
        menuDishCount: menu?.dishes.length ?? 0,
        dishCounts,
        employees: checkins.map((checkin) => ({
          fullName: checkin.user.fullName,
          employeeId: checkin.user.employeeId,
          dishName: checkin.dishName,
          checkedInAt: checkin.checkedInAt,
        })),
      },
    };
  }
  }
