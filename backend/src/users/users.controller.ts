import { Controller, Get, Patch, Req, Body, UnauthorizedException } from '@nestjs/common';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import type { Request } from 'express';

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  getMyProfile(@Req() req: Request) {
	if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.usersService.getProfile(req.user.id); // req.user vient du JWT
  }

  @Patch('me')
  updateMyProfile(@Req() req: Request, @Body() dto: UpdateUserDto) {
	if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.usersService.updateProfile(req.user.id, dto);
  }
}