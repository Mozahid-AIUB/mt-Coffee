
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';

import { PrismaService } from '../../database/prisma.service';
import { ListUsersDto } from './dto/list-users.dto';

// Everything the employee list needs, and nothing more: no password hash,
// and no fields the page has no use for.
const LIST_FIELDS = {
  id: true,
  fullName: true,
  employeeId: true,
  phone: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The employee list, optionally filtered.
   *
   * Search covers the four things an admin would look someone up by, since
   * they rarely know which one they remember.
   */
  async listUsers(dto: ListUsersDto) {
    const search = dto.search?.trim();

    const where: Prisma.UserWhereInput = {
      ...(dto.isActive !== undefined && { isActive: dto.isActive === 'true' }),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { employeeId: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
        ],
      }),
    };

    const users = await this.prisma.user.findMany({
      where,
      select: LIST_FIELDS,
      orderBy: [
        // Deactivated accounts last: the active roster is what gets worked
        // with, and a long tail of former employees would bury it
        { isActive: 'desc' },
        { fullName: 'asc' },
      ],
    });

    return {
      success: true,
      message: 'Employees retrieved successfully.',
      data: users,
    };
  }

  /**
   * Activates or deactivates an account.
   *
   * Deactivating is how someone is removed: the rows they own — check-ins,
   * orders — are kept for the reports, and LoginAuthService refuses a
   * sign-in while isActive is false.
   */
  async setActive(targetId: string, isActive: boolean, actingUserId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, role: true, isActive: true, fullName: true },
    });

    if (!user) {
      throw new NotFoundException('Employee not found.');
    }

    // Locking yourself out is never what was meant, and it would take an
    // admin to undo
    if (targetId === actingUserId) {
      throw new ForbiddenException(
        'You cannot deactivate your own account.',
      );
    }

    // An admin deactivating another admin can leave nobody able to serve
    // orders or publish a menu
    if (user.role === UserRole.ADMIN && !isActive) {
      throw new ForbiddenException(
        'Administrator accounts cannot be deactivated here.',
      );
    }

    // Already in the requested state: nothing to write
    if (user.isActive === isActive) {
      return {
        success: true,
        message: `${user.fullName} is already ${isActive ? 'active' : 'inactive'}.`,
        data: await this.prisma.user.findUnique({
          where: { id: targetId },
          select: LIST_FIELDS,
        }),
      };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.user.update({
        where: { id: targetId },
        data: { isActive },
        select: LIST_FIELDS,
      });

      // A deactivated account must not keep a live session: revoking the
      // refresh tokens ends every signed-in device once its short-lived
      // access token expires.
      if (!isActive) {
        await tx.refreshToken.updateMany({
          where: { userId: targetId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return result;
    });

    return {
      success: true,
      message: `${updated.fullName} ${isActive ? 'activated' : 'deactivated'}.`,
      data: updated,
    };
  }
}
