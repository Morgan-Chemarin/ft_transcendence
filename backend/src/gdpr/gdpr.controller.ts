import {
  Controller,
  Get,
  Delete,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { GdprService } from './gdpr.service.js';
import '../auth/interfaces/auth-request.interface.js';

@Controller('users')
export class GdprController {
  constructor(private readonly gdpr: GdprService) {}

  // ID comes from the JWT (req.user), never from the URL: a user can only edit
  // The routes must be protected by the global JwtAuthGuard

  // Rectification (art. 16) is NOT handled here: it is a plain profile edit,
  // served by UsersController @Patch('me') -> UsersService.updateProfile.
  // Declaring @Patch('me') here too would collide on the same route (both use
  // @Controller('users')) and silently shadow the other handler.

  // GET /users/me/gdpr : we want to export only authenticated user's data : we take the ID from the JWT and not from URL : no export datas of others users
  @Get('me/gdpr')
  export(@Req() req: Request) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.gdpr.exportData(req.user.id);
  }

  @Delete('me')
  remove(@Req() req: Request) {
    if (!req.user) throw new UnauthorizedException('User not authenticated');
    return this.gdpr.anonymize(req.user.id);
  }
}
