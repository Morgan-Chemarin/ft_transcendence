import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { StatusGateway } from './status.gateway';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, JwtModule.register({})], 
  providers: [StatusGateway],
})
export class WebsocketsModule {}