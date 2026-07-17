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
import { UtilsGateway } from './utils/utils.gateway';
import { UtilsService } from './utils/utils.service';
import { BotGateway } from './bot/bot.gateway';
import { BotService } from './bot/bot.service';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  providers: [ConnectionGateway, PresenceService, GameGateway, GameService, FriendshipGateway, InvitationGateway, InvitationService, ReplayGateway, ReplayService, UtilsGateway, UtilsService, BotGateway, BotService],
  exports: [PresenceService, GameService, InvitationService, ReplayService, UtilsService, BotService, FriendshipGateway],
})
export class WebsocketsModule {}
