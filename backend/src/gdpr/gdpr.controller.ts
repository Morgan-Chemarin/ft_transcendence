import {
  Controller,
  Get,
  Patch,
  Delete,
  Param,
  Body,
  ParseIntPipe,
} from '@nestjs/common';
import { GdprService } from './gdpr.service.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

@Controller('users')
export class GdprController {
  constructor(private readonly gdpr: GdprService) {}

  //Get /users/:id/gdpr -> we export data about user 'id'
  @Get(':id/gdpr')
  export(@Param('id', ParseIntPipe) id: number) {
    // ID from JWT not URL
    // Waiting jmagand auth one for this
    return this.gdpr.exportData(id);
  }
}
