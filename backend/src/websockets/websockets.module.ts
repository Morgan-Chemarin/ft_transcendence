import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConnectionGateway } from './connection/connection.gateway';
import { PrismaModule } from '../prisma/prisma.module';
import { PresenceService } from './connection/presence.service';
import { GameGateway } from './game/game.gateway';
import { GameService } from './game/game.service';
import { FriendshipGateway } from './friendship/friendship.gateway';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  providers: [ConnectionGateway, PresenceService, GameGateway, GameService, FriendshipGateway],
  exports: [PresenceService, GameService, FriendshipGateway],
})
export class WebsocketsModule {}
