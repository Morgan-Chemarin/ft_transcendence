import {
  Controller,
  Get,
  Req,
  Query,
  Param,
  UnauthorizedException,
  Patch,
  Body,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  getMyProfile(@Req() req: any) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.usersService.getMyProfile(req.user.id);
  }

  @Get('search')
  searchUsers(@Query('username') username: string) {
    if (!username?.trim()) return [];
    return this.usersService.getUsersByNames(username);
  }

  @Get(':username')
  getUserByUsername(@Param('username') username: string) {
    return this.usersService.getUserByName(username);
  }

  @Patch('me')
  updateMyProfile(@Req() req: any, @Body() dto: UpdateUserDto) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.usersService.updateProfile(req.user.id, dto);
  }
}
