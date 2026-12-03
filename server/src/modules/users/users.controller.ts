
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { UsersService } from './users.service';
import { ListUsersDto } from './dto/list-users.dto';
import { SetActiveDto } from './dto/set-active.dto';

interface AuthenticatedRequest extends Request {
  user: { id: string; email: string; role: string };
}

@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async listUsers(@Query() listUsersDto: ListUsersDto) {
    return this.usersService.listUsers(listUsersDto);
  }

  @Patch(':id/active')
  async setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() setActiveDto: SetActiveDto,
    @Req() request: AuthenticatedRequest,
  ) {
    // The caller's own id, so the service can refuse self-deactivation
    return this.usersService.setActive(
      id,
      setActiveDto.isActive,
      request.user.id,
    );
  }
}
