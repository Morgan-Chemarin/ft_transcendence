import {
  Controller,
  Get,
  Post,
  Req,
  UseInterceptors,
  UploadedFile,
  Param,
  Res,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AvatarService } from './avatar.service';
import { Public } from '../../common/decorators/public-decorator';
import { join } from 'path';
import type { Response } from 'express';
import { existsSync } from 'fs';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import type { JwtUserPayload } from 'src/auth/interfaces/auth-request.interface';

@Controller('users')
export class AvatarController {
  constructor(private avatarService: AvatarService) {}

  @Public()
  @Get(':id/avatar')
  async getAvatar(@Param('id') id: string, @Res() res: Response) {
    const user = await this.avatarService.getAvatar(Number(id));
    const filePath = join(process.cwd(), 'uploads', user.avatarUrl);
    if (!existsSync(filePath))
      throw new NotFoundException('Avatar file not found on disk');
    res.sendFile(filePath);
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: { fileSize: 1 * 1024 * 1024 }, // 1Mo
    }),
  )
  async uploadAvatar(
    @CurrentUser() user: JwtUserPayload,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (user) throw new UnauthorizedException('User not authenticated');
    if (!file) throw new BadRequestException('No file provided');
    return this.avatarService.uploadAvatar(user.id, file);
  }
}
