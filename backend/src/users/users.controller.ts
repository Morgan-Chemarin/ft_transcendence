import {
  Controller,
  Get,
  Patch,
  Req,
  Body,
  UnauthorizedException,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Param,
  Delete,
  Query,
  NotFoundException,
  Res,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { AddFriendDto } from './dto/add-friend.dto';
import { join } from 'path';
import type { Response } from 'express';
import { createReadStream, existsSync } from 'fs';

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  getMyProfile(@Req() req: any) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.usersService.getMyProfile(req.user.id); // req.user comes from JWT
  }

  @Patch('me')
  updateMyProfile(@Req() req: any, @Body() dto: UpdateUserDto) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.usersService.updateProfile(req.user.id, dto);
  }

  @Get('search')
  searchUsers(@Query('username') username: string) {
    if (!username?.trim()) {
      return [];
    }
    return this.usersService.getUsersByNames(username);
  }

@Get(':id/avatar')
  async getAvatar(@Param('id') id: string, @Res() res: Response) {
    const user = await this.usersService.getAvatar(Number(id));

    const filePath = join(process.cwd(), 'uploads', user.avatarUrl);

    if (!existsSync(filePath)) {
      throw new NotFoundException('Avatar file not found on disk');
    }

    res.sendFile(filePath);
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: {
        // Upscale upload limit: 1Mo
        fileSize: 1 * 1024 * 1024,
      },
    }),
  )
  async uploadAvatar(
    @Req() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file provided');
    return this.usersService.uploadAvatar(req.user.id, file);
  }

  @Get('friends')
  async getFriends(@Req() req: any) {
    return this.usersService.getFriendsList(req.user.id);
  }

  @Get('friends/pending')
  async getPending(@Req() req: any) {
    return this.usersService.getPendingRequests(req.user.id);
  }

  @Post('friends/request')
  async requestFriend(@Req() req: any, @Body() dto: AddFriendDto) {
    return this.usersService.sendFriendRequest(req.user.id, dto);
  }

  @Patch('friends/accept/:requesterId')
  async acceptFriend(
    @Req() req: any,
    @Param('requesterId') requesterId: string,
  ) {
    return this.usersService.acceptFriendRequest(
      req.user.id,
      Number(requesterId),
    );
  }

  @Delete('friends/reject/:requesterId')
  async rejectFriend(
    @Req() req: any,
    @Param('requesterId') requesterId: string,
  ) {
    return this.usersService.rejectFriendRequest(
      req.user.id,
      Number(requesterId),
    );
  }

  @Delete('friends/:friendId')
  async removeFriend(@Req() req: any, @Param('friendId') friendId: string) {
    return this.usersService.removeFriend(req.user.id, Number(friendId));
  }

  @Get(':username')
  getUserByUsername(@Param('username') username: string) {
    return this.usersService.getUserByName(username);
  }
}
