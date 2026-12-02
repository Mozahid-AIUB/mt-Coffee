
import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../../database/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

// Matches registration
const SALT_ROUNDS = 10;

// Everything a client needs about the signed-in user, and nothing more:
// no password hash, and no fields a client has no use for.
const PROFILE_FIELDS = {
  id: true,
  fullName: true,
  employeeId: true,
  email: true,
  role: true,
  isActive: true,
} as const;

@Injectable()
export class MeAuthService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The signed-in user, read from the database.
   *
   * The JWT carries only id, email and role, so a client that needs the
   * full name — the mobile app's profile screen, for one — has to come
   * here for it.
   */
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: PROFILE_FIELDS,
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return {
      success: true,
      message: 'User information retrieved successfully.',
      data: user,
    };
  }

  /**
   * Updates the fields a user may change about themselves.
   *
   * Email and employee ID are not among them: both identify the account at
   * sign-in, so changing either is an administrative action.
   */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const data: { fullName?: string } = {};

    if (dto.fullName !== undefined) {
      data.fullName = dto.fullName;
    }

    if (Object.keys(data).length === 0) {
      // Nothing to write, but the client still wants the current profile
      return this.getProfile(userId);
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      select: PROFILE_FIELDS,
    });

    return {
      success: true,
      message: 'Profile updated successfully.',
      data: user,
    };
  }

  /**
   * Changes the password, after proving the current one.
   *
   * Every refresh token is revoked afterwards, so a session opened with the
   * old password cannot outlive it — the usual reason to change a password
   * is that someone else may have had it.
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const currentIsValid = await bcrypt.compare(
      dto.currentPassword,
      user.password,
    );

    if (!currentIsValid) {
      throw new UnauthorizedException('Your current password is incorrect.');
    }

    const sameAsCurrent = await bcrypt.compare(
      dto.newPassword,
      user.password,
    );

    if (sameAsCurrent) {
      throw new UnauthorizedException(
        'Your new password must be different from the current one.',
      );
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      }),
      // Sign out everywhere else. The caller's access token stays valid
      // until it expires, which is short enough not to matter.
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return {
      success: true,
      message: 'Password changed successfully. Please sign in again.',
      data: null,
    };
  }
}
