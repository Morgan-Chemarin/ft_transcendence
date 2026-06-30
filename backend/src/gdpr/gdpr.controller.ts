import {
  Controller,
  Get,
  Patch,
  Delete,
  // Param,
  Body,
  // ParseIntPipe,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { GdprService } from './gdpr.service.js';
import { UpdateUserDto } from '../users/dto/update-user.dto.js';
import '../auth/interfaces/auth-request.interface.js';

@Controller('users')
export class GdprController {
  constructor(private readonly gdpr: GdprService) {}

  // ID comes from the JWT (req.user), never from the URL: a user can only edit
  // The routes must be protected by the global JwtAuthGuard

  // GET /users/me/gdpr : we want to export only authenticated user's data : we take the ID from the JWT and not from URL : no export datas of others users
  @Get('me/gdpr')
  export(@Req() req: Request) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.gdpr.exportData(req.user.id);
  }

  @Patch('me')
  update(@Req() req: Request, @Body() dto: UpdateUserDto) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.gdpr.updateData(req.user.id, dto);
  }

  @Delete('me')
  remove(@Req() req: Request) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.gdpr.anonymize(req.user.id);
  }
}
