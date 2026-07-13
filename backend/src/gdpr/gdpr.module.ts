import { Module } from '@nestjs/common';
import { GdprController } from './gdpr.controller.js';
import { GdprService } from './gdpr.service.js';
import { MailModule } from 'src/mail/mail.module';

@Module({
  imports: [MailModule],
  controllers: [GdprController],
  providers: [GdprService],
})
export class GdprModule {}
