
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { PrismaService } from '../../database/prisma.service';
import { PushService } from '../push/push.service';

// How long before check-in closes the reminder goes out
const REMIND_BEFORE_MS = 60 * 60 * 1000;

@Injectable()
export class LunchReminderService {
  private readonly logger = new Logger(LunchReminderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pushService: PushService,
  ) {}

  /**
   * Reminds the people who have not checked in that check-in is about to
   * close.
   *
   * This polls rather than firing at one fixed hour, because
   * each menu carries its own cutoffAt and an admin can move it. A fixed
   * schedule would send the reminder at the wrong time the moment anybody
   * changed a cut-off.
   *
   * Every thirty minutes means the reminder lands between 30 and 60
   * minutes before the cut-off — close enough to act on, and far enough
   * ahead to still have time.
   */
  @Cron(CronExpression.EVERY_30_MINUTES)
  async sendCheckinReminders() {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + REMIND_BEFORE_MS);

    // Menus whose cut-off falls inside the next hour and that have not been
    // reminded about yet. reminderSentAt is what keeps this to one send per
    // menu across restarts.
    const menus = await this.prisma.lunchMenu.findMany({
      where: {
        cutoffAt: { gt: now, lte: windowEnd },
        reminderSentAt: null,
      },
      select: {
        id: true,
        date: true,
        cutoffAt: true,
        checkins: { select: { userId: true } },
      },
    });

    for (const menu of menus) {
      await this.remindFor(menu);
    }
  }

  private async remindFor(menu: {
    id: string;
    date: Date;
    cutoffAt: Date;
    checkins: { userId: string }[];
  }) {
    const checkedIn = new Set(menu.checkins.map((c) => c.userId));

    // Everyone who could still check in: active employees and admins alike,
    // since the tea server eats lunch too.
    const candidates = await this.prisma.user.findMany({
      where: { isActive: true },
      select: { id: true },
    });

    const pending = candidates
      .map((u) => u.id)
      .filter((id) => !checkedIn.has(id));

    // Claim the menu before sending. Two instances running this at once
    // would otherwise both send; the updateMany only matches while
    // reminderSentAt is still null, so exactly one of them wins.
    const claimed = await this.prisma.lunchMenu.updateMany({
      where: { id: menu.id, reminderSentAt: null },
      data: { reminderSentAt: new Date() },
    });

    if (claimed.count === 0) return;

    if (pending.length === 0) {
      this.logger.log(
        `Lunch reminder for ${this.dateLabel(menu.date)}: everyone has checked in.`,
      );
      return;
    }

    const closesAt = menu.cutoffAt.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Dhaka',
    });

    try {
      const result = await this.pushService.notifyUsers(pending, {
        title: 'Lunch check-in closes soon',
        body: `Check in by ${closesAt} to have lunch tomorrow.`,
        data: { type: 'lunch-reminder', menuId: menu.id },
      });

      this.logger.log(
        `Lunch reminder for ${this.dateLabel(menu.date)}: ` +
          `${pending.length} without a check-in, ${result.sentCount} notified.`,
      );
    } catch (error) {
      // The menu stays claimed: a failed send is not worth retrying every
      // 30 minutes until the cut-off passes, and the logs record it.
      this.logger.error(
        `Could not send the lunch reminder for ${this.dateLabel(menu.date)}.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private dateLabel(date: Date) {
    return date.toISOString().slice(0, 10);
  }
}
