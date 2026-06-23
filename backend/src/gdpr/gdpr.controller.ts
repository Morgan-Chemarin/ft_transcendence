import {
  Controller,
  Get,
  Patch,
  Delete,
  Param,
  Body,
  ParseIntPipe,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { GdprService } from './gdpr.service.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
// Importing the interface forces TS to load the declaration merging (req.user typed)
import '../auth/interfaces/auth-request.interface.js';

@Controller('users')
export class GdprController {
  constructor(private readonly gdpr: GdprService) {}

  // GET /users/me/gdpr -> export the authenticated user's data.
  // ID comes from the JWT (req.user), never from the URL: no IDOR (a user can
  // only export their OWN data). Route protected by the global JwtAuthGuard.
  @Get('me/gdpr')
  export(@Req() req: Request) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.gdpr.exportData(req.user.id);
  }
}
