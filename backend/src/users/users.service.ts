import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import path from 'path';
import { createWriteStream } from 'fs';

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
        email: true,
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

  async uploadAvatar(userId: number, file: Express.Multer.File) {
    // Generates unique name to avoid conflict
    const fileExtension = file.originalname.split('.').pop();
    const fileName = `avatar_${userId}_${Date.now()}.${fileExtension}`;
    const filePath = path.join(process.cwd(), 'uploads', fileName);

    // Write file
    return new Promise((resolve, reject) => {
      const writeStream = createWriteStream(filePath);
      writeStream.write(file.buffer);
      writeStream.end();

      writeStream.on('finish', async () => {
        // Update URL in database
        const updatedUser = await this.prisma.user.update({
          where: { id: userId },
          data: { avatarUrl: fileName }, // Filename
          select: { id: true, username: true, avatarUrl: true },
        });
        resolve(updatedUser);
      });

      writeStream.on('error', reject);
    });
  }
}
