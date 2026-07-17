import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConnectionGateway } from './connection/connection.gateway';
import { PrismaModule } from '../prisma/prisma.module';
import { PresenceService } from './connection/presence.service';
import { GameGateway } from './game/game.gateway';
import { GameService } from './game/game.service';
import { FriendshipGateway } from './friendship/friendship.gateway';
import { InvitationGateway } from './invitation/invitation.gateway';
import { InvitationService } from './invitation/invitation.service';
import { ReplayGateway } from './replay/replay.gateway';
import { ReplayService } from './replay/replay.service';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  providers: [ConnectionGateway, PresenceService, GameGateway, GameService, FriendshipGateway, InvitationGateway, InvitationService, ReplayGateway, ReplayService],
  exports: [PresenceService, GameService, InvitationService, ReplayService, FriendshipGateway],
})
export class WebsocketsModule {}
