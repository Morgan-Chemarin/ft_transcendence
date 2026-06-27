import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // Search a user by ID
  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      // select alllows to select the returned fields
      select: {
        id: true,
		email:true,
        username: true,
        anonymized: true,
        avatarUrl: true,
        status: true,
		createdAt: true,
      },
    });
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return user;
  }

  async updateProfile(userId: number, dto: UpdateUserDto) {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: dto,
        select: {
          id: true,
          username: true,
          email: true,
          avatarUrl: true,
          anonymized: true,
          status: true,
        },
      });
    } catch (e) {
      //in case the user try to update to an already existing username / email
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const fields = Array.isArray(e.meta?.target)
          ? (e.meta.target as string[]).join(', ')
          : 'username or email';
        throw new ConflictException(`Already in use: ${fields}`);
      }
      throw e;
    }
  }
}
