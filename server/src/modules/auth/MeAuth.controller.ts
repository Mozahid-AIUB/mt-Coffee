
import {
    Body,
    Controller,
    Get,
    Patch,
    Req,
    UseGuards,
  } from '@nestjs/common';
  import { Throttle } from '@nestjs/throttler';
  import { Request } from 'express';

  import { JwtAuthGuard } from './jwt-auth.guard';
  import { Roles } from './decorators/roles.decorator';
  import { RolesGuard } from './roles.guard';
  import { MeAuthService } from './MeAuth.service';
  import { ChangePasswordDto } from './dto/change-password.dto';
  import { UpdateProfileDto } from './dto/update-profile.dto';

  interface AuthenticatedRequest extends Request {
    user: {
      id: string;
      email: string;
      role: string;
    };
  }

  @Controller('auth')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('EMPLOYEE', 'ADMIN')
  export class MeAuthController {
    constructor(private readonly meAuthService: MeAuthService) {}

    @Get('me')
    getProfile(@Req() request: AuthenticatedRequest) {
      return this.meAuthService.getProfile(request.user.id);
    }

    @Patch('me')
    updateProfile(
      @Req() request: AuthenticatedRequest,
      @Body() updateProfileDto: UpdateProfileDto,
    ) {
      return this.meAuthService.updateProfile(
        request.user.id,
        updateProfileDto,
      );
    }

    // Rate limited like login: this endpoint also takes a password guess
    @Throttle({ default: { limit: 5, ttl: 60000 } })
    @Patch('me/password')
    changePassword(
      @Req() request: AuthenticatedRequest,
      @Body() changePasswordDto: ChangePasswordDto,
    ) {
      return this.meAuthService.changePassword(
        request.user.id,
        changePasswordDto,
      );
    }
  }
