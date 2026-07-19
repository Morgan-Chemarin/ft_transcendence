import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import type { JwtUserPayload } from 'src/auth/interfaces/auth-request.interface';

@Controller('chat')
export class ChatController {
  constructor(private chatService: ChatService) {}

  @Post('send')
  @HttpCode(HttpStatus.OK)
  async sendMessage(
    @CurrentUser() user: JwtUserPayload,
    @Body() dto: SendMessageDto,
  ) {
    return this.chatService.sendMessage(user.id, dto);
  }

  @Get('conversation/:recipientId')
  async getConversation(
    @CurrentUser() user: JwtUserPayload,
    @Param('recipientId', ParseIntPipe) recipientId: number,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.chatService.getConversation(
      user.id,
      recipientId,
      limit ? parseInt(limit, 10) : 50,
      offset ? parseInt(offset, 10) : 0,
    );
  }

  @Patch('read/:senderId')
  @HttpCode(HttpStatus.OK)
  async markAsRead(
    @CurrentUser() user: JwtUserPayload,
    @Param('senderId', ParseIntPipe) senderId: number,
  ) {
    return this.chatService.markAsRead(user.id, senderId);
  }

  @Post('block/:blockedId')
  @HttpCode(HttpStatus.OK)
  async blockUser(
    @CurrentUser() user: JwtUserPayload,
    @Param('blockedId', ParseIntPipe) blockedId: number,
  ) {
    return this.chatService.blockUser(user.id, blockedId);
  }

  @Get('block/status/:userId')
  async getBlockStatus(
    @CurrentUser() user: JwtUserPayload,
    @Param('userId', ParseIntPipe) userId: number,
  ) {
    return this.chatService.getBlockStatus(user.id, userId);
  }

  @Delete('block/:blockedId')
  @HttpCode(HttpStatus.OK)
  async unblockUser(
    @CurrentUser() user: JwtUserPayload,
    @Param('blockedId', ParseIntPipe) blockedId: number,
  ) {
    return this.chatService.unblockUser(user.id, blockedId);
  }
}
