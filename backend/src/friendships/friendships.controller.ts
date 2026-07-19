import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UnauthorizedException,
} from '@nestjs/common';
import { FriendshipsService } from './friendships.service';
import { AddFriendDto } from './dto/add-friend.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import type { JwtUserPayload } from 'src/auth/interfaces/auth-request.interface';

@Controller('friends')
export class FriendshipsController {
  constructor(private friendshipsService: FriendshipsService) {}

  @Get('list')
  async getFriends(@CurrentUser() user: JwtUserPayload) {
    if (!user) throw new UnauthorizedException('User not authenticated');
    return this.friendshipsService.getFriendsList(user.id);
  }

  @Get('/pending')
  async getPending(@CurrentUser() user: JwtUserPayload) {
    if (!user) throw new UnauthorizedException('User not authenticated');
    return this.friendshipsService.getPendingRequests(user.id);
  }

  @Post('/request')
  async requestFriend(
    @CurrentUser() user: JwtUserPayload,
    @Body() dto: AddFriendDto,
  ) {
    if (!user) throw new UnauthorizedException('User not authenticated');
    return this.friendshipsService.sendFriendRequest(user.id, dto);
  }

  @Patch('/accept/:requesterId')
  async acceptFriend(
    @CurrentUser() user: JwtUserPayload,
    @Param('requesterId') requesterId: string,
  ) {
    if (!user) throw new UnauthorizedException('User not authenticated');
    return this.friendshipsService.acceptFriendRequest(
      user.id,
      Number(requesterId),
    );
  }

  @Delete('/reject/:requesterId')
  async rejectFriend(
    @CurrentUser() user: JwtUserPayload,
    @Param('requesterId') requesterId: string,
  ) {
    if (!user) throw new UnauthorizedException('User not authenticated');
    return this.friendshipsService.rejectFriendRequest(
      user.id,
      Number(requesterId),
    );
  }

  @Delete('/:friendId')
  async removeFriend(
    @CurrentUser() user: JwtUserPayload,
    @Param('friendId') friendId: string,
  ) {
    if (!user) throw new UnauthorizedException('User not authenticated');
    return this.friendshipsService.removeFriend(user.id, Number(friendId));
  }
}
