import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import path from 'path';
import { createWriteStream } from 'fs';
import { unlink } from 'fs/promises';
import { AddFriendDto } from './dto/add-friend.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // =========================================================================
  // PROFILE
  // =========================================================================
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

  async getUserByUsername(username: string) {
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        status: true,
        createdAt: true,
      },
    });

    if (!user) throw new NotFoundException(`User not found`);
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


  // =========================================================================
  // AVATAR
  // =========================================================================
  async uploadAvatar(userId: number, file: Express.Multer.File) {
    // Generates unique name to avoid conflict
    const fileExtension = file.originalname.split('.').pop();

    if (!fileExtension) throw new BadRequestException('Invalid file extension');

    const fileName = `avatar_${userId}_${Date.now()}.${fileExtension}`;
    const filePath = path.join(process.cwd(), 'uploads', fileName);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });
  
    const oldAvatar = user?.avatarUrl;

    try {
      // Write file
      await new Promise<void>((resolve, reject) => {
        const writeStream = createWriteStream(filePath);
        writeStream.write(file.buffer);
        writeStream.end();
        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
      });
  
      // Update URL in database
      const updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: { avatarUrl: fileName },
        select: { id: true, username: true, avatarUrl: true },
      });

      // delete old avatar if not default one
      if (oldAvatar && oldAvatar !== 'default_avatar.png') {
        const oldAvatarPath = path.join(process.cwd(), 'uploads', oldAvatar);
  
        try {
          await unlink(oldAvatarPath);
        } catch (err) {
          console.error('Failed to delete old avatar:', err);
        }
      }
  
      return updatedUser;
    } catch (error) {
      // Delete created file
      const fs = require('fs');
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      throw error;
    }
  }

  // =========================================================================
  // FRIENDS
  // =========================================================================
  async sendFriendRequest(userId: number, dto: AddFriendDto) {
    if (userId === dto.receiverId) {
      throw new BadRequestException('Cannot add yourself as a friend');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: dto.receiverId },
    });

    if (!targetUser) {
      throw new NotFoundException('Target user not found');
    }

    const existing = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: userId, receiverId: dto.receiverId },
          { requesterId: dto.receiverId, receiverId: userId },
        ],
      },
    });

    if (existing) {
      throw new BadRequestException(
        'Friend request already sent or you are already friends.',
      );
    }

    return this.prisma.friendship.create({
      data: {
        requesterId: userId,
        receiverId: dto.receiverId,
        status: 'pending',
      },
    });
  }

  async acceptFriendRequest(userId: number, requesterId: number) {
    const friendship = await this.prisma.friendship.findFirst({
      where: {
        requesterId: requesterId,
        receiverId: userId,
        status: 'pending',
      },
    });

    if (!friendship) {
      throw new NotFoundException('No pending friend request found from this user');
    }

    return this.prisma.friendship.update({
      where: { id: friendship.id },
      data: { status: 'accepted' },
    });
  }

  async rejectFriendRequest(userId: number, requesterId: number) {
    const friendship = await this.prisma.friendship.findFirst({
      where: {
        requesterId: requesterId,
        receiverId: userId,
        status: 'pending',
      },
    });

    if (!friendship) {
      throw new NotFoundException('No pending friend request found from this user');
    }

    await this.prisma.friendship.delete({
      where: { id: friendship.id },
    });

    return { message: 'Friend request rejected' };
  }

  async removeFriend(userId: number, friendId: number) {
    // Looking for both relations
    const friendship = await this.prisma.friendship.findFirst({
      where: {
        status: 'accepted',
        OR: [
          { requesterId: userId, receiverId: friendId },
          { requesterId: friendId, receiverId: userId },
        ],
      },
    });

    if (!friendship) {
      throw new NotFoundException('You are not friends with this user');
    }

    await this.prisma.friendship.delete({
      where: { id: friendship.id },
    });

    return { message: 'Friend removed successfully' };
  }

  async getFriendsList(userId: number) {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: 'accepted',
        OR: [
          { requesterId: userId },
          { receiverId: userId },
        ],
      },
      include: {
        requester: { select: { id: true, username: true, avatarUrl: true, status: true } },
        receiver: { select: { id: true, username: true, avatarUrl: true, status: true } },
      },
    });

    // Send only friend, not our user himself
    return friendships.map((f) => {
      return f.requesterId === userId ? f.receiver : f.requester;
    });
  }

  async getPendingRequests(userId: number) {
    return this.prisma.friendship.findMany({
      where: {
        receiverId: userId,
        status: 'pending',
      },
      select: {
        id: true,
        requester: { select: { id: true, username: true, avatarUrl: true, status: true } },
      },
    });
  }
}