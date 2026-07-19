import {
  Controller,
  Get,
  Query,
  Param,
  Patch,
  Body,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import type { JwtUserPayload } from 'src/auth/interfaces/auth-request.interface';

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  getMyProfile(@CurrentUser() user: JwtUserPayload) {
    return this.usersService.getMyProfile(user.id);
  }

  @Get('search')
  searchUsers(
    @Query('username') username: string,
    @CurrentUser() user: JwtUserPayload,
  ) {
    if (!username?.trim()) return [];
    return this.usersService.getUsersByNames(username, user.id);
  }

  @Get(':username')
  getUserByUsername(@Param('username') username: string) {
    return this.usersService.getUserByName(username);
  }

  @Patch('me')
  updateMyProfile(
    @CurrentUser() user: JwtUserPayload,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateProfile(user.id, dto);
  }
}
