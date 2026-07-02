import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConnectionGateway } from './gateway/connection.gateway';
import { PrismaModule } from '../prisma/prisma.module';
import { PresenceService } from './presence/presence.service';
import { GameGateway } from './gateway/game.gateway';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  providers: [ConnectionGateway, PresenceService, GameGateway],
  exports: [PresenceService],
})
export class WebsocketsModule {}
