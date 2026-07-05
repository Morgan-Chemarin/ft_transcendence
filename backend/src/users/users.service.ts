import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import path from 'path';
import { createWriteStream } from 'fs';
import { unlink } from 'fs/promises';
import { AddFriendDto } from './dto/add-friend.dto';
import { randomUUID } from 'crypto';
import { getRequestId } from 'src/common/context/request.context';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name); // Allow to use this.logger.log !

  constructor(private prisma: PrismaService) {}

  // =========================================================================
  // PROFILE
  // =========================================================================
  async getMyProfile(userId: number) {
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
    if (!user) {
      this.logger.warn(`[${getRequestId()}] User id=${userId} not found`);
      throw new NotFoundException(`User ${userId} not found`);
    }
    return user;
  }

  async getUserByName(username: string) {
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        status: true,
      },
    });

    if (!user) {
      this.logger.warn(`[${getRequestId()}] User ${username} not found`);
      throw new NotFoundException(`User ${username} not found`);
    }
    return user;
  }

  async getUsersByNames(username: string) {
    return await this.prisma.user.findMany({
      where: {
        username: {
          contains: username,
          mode: 'insensitive',
        },
      },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        status: true,
      },
      take: 10,
    });
  }

  async updateProfile(userId: number, dto: UpdateUserDto) {
    this.logger.log(`[${getRequestId()}] Update profile userId=${userId}`);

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
        this.logger.warn(
          `[${getRequestId()}] Conflict update userId=${userId}`,
        );
        throw new ConflictException('Username or email already in use');
      }
      this.logger.error(
        `[${getRequestId()}] Update profile failed userId=${userId}`,
        e instanceof Error ? e.stack : String(e),
      );
      throw e;
    }
  }

  // =========================================================================
  // AVATAR
  // =========================================================================
  async uploadAvatar(userId: number, file: Express.Multer.File) {
    this.logger.log(`[${getRequestId()}] Avatar upload userId=${userId}`);

    // Generates unique name to avoid conflict
    const fileExtension = file.originalname.split('.').pop();
    if (!fileExtension) {
      this.logger.warn(
        `[${getRequestId()}] Invalid extension userId=${userId}`,
      );
      throw new BadRequestException('Invalid file extension');
    }

    // Do not accept other MIME type
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimes.includes(file.mimetype)) {
      this.logger.warn(`[${getRequestId()}] Invalid mime userId=${userId}`);
      throw new BadRequestException(
        'Invalid file type. Only images are allowed.',
      );
    }

    const fileName = `avatar_${userId}_${randomUUID()}.${fileExtension}`;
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

      this.logger.log(`[${getRequestId()}] Avatar updated userId=${userId}`);

      // delete old avatar if not default one
      if (oldAvatar && oldAvatar !== 'default_avatar.png') {
        const oldAvatarPath = path.join(process.cwd(), 'uploads', oldAvatar);

        unlink(oldAvatarPath).catch((err) =>
          this.logger.warn(
            `[${getRequestId()}] Failed to delete old avatar on userId=${userId}: ${err.message}`,
          ),
        );
      }

      return updatedUser;
    } catch (error) {
      this.logger.error(
        `[${getRequestId()}] Avatar upload failed userId=${userId}`,
        error instanceof Error ? error.stack : String(error),
      );

      // Delete created file
      try {
        await unlink(filePath);
      } catch (unlinkErr) {
        this.logger.error(
          `[${getRequestId()}] Failed to cleanup uploaded file after error`,
          unlinkErr,
        );
      }
      throw error;
    }
  }

  // =========================================================================
  // FRIENDS
  // =========================================================================
  async sendFriendRequest(userId: number, dto: AddFriendDto) {
    this.logger.log(
      `[${getRequestId()}] Friend request userId=${userId} -> ${dto.receiverId}`,
    );

    if (userId === dto.receiverId) {
      this.logger.warn(
        `[${getRequestId()}] Self friend request userId=${userId}`,
      );
      throw new BadRequestException('Cannot add yourself');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: dto.receiverId },
    });

    if (!targetUser) {
      this.logger.warn(
        `[${getRequestId()}] Target not found id=${dto.receiverId}`,
      );
      throw new NotFoundException('Target user not found');
    }

    try {
      return await this.prisma.friendship.create({
        data: {
          requesterId: userId,
          receiverId: dto.receiverId,
          status: 'pending',
        },
      });
    } catch (e) {
      //P2002 is for Violation of a @unique constraint
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        this.logger.warn(
          `[${getRequestId()}] Duplicate friend request userId=${userId}`,
        );
        throw new BadRequestException(
          'Friend request already sent or you are already friends.',
        );
      }
      this.logger.error(
        `[${getRequestId()}] Friend request error userId=${userId}`,
      );
      throw e;
    }
  }

  async acceptFriendRequest(userId: number, requesterId: number) {
    this.logger.log(
      `[${getRequestId()}] Accept friend request userId=${userId} requesterId=${requesterId}`,
    );

    const friendship = await this.prisma.friendship.findFirst({
      where: {
        requesterId: requesterId,
        receiverId: userId,
        status: 'pending',
      },
    });

    if (!friendship) {
      this.logger.warn(
        `[${getRequestId()}] No pending request userId=${userId} requesterId=${requesterId}`,
      );
      throw new NotFoundException(
        'No pending friend request found from this user',
      );
    }

    return this.prisma.friendship.update({
      where: { id: friendship.id },
      data: { status: 'accepted' },
    });
  }

  async rejectFriendRequest(userId: number, requesterId: number) {
    this.logger.log(
      `[${getRequestId()}] Reject friend request userId=${userId} requesterId=${requesterId}`,
    );

    const friendship = await this.prisma.friendship.findFirst({
      where: {
        requesterId: requesterId,
        receiverId: userId,
        status: 'pending',
      },
    });

    if (!friendship) {
      this.logger.warn(
        `[${getRequestId()}] No pending request to reject userId=${userId} requesterId=${requesterId}`,
      );
      throw new NotFoundException(
        'No pending friend request found from this user',
      );
    }

    await this.prisma.friendship.delete({
      where: { id: friendship.id },
    });

    this.logger.log(
      `[${getRequestId()}] Friend request rejected userId=${userId} requesterId=${requesterId}`,
    );
    return { message: 'Friend request rejected' };
  }

  async removeFriend(userId: number, friendId: number) {
    this.logger.log(
      `[${getRequestId()}] Remove friend userId=${userId} friendId=${friendId}`,
    );
    // Looking for both relations
    const friendship = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: userId, receiverId: friendId },
          { requesterId: friendId, receiverId: userId },
        ],
      },
    });

    if (!friendship) {
      this.logger.warn(
        `[${getRequestId()}] Remove failed no relation userId=${userId} friendId=${friendId}`,
      );
      throw new NotFoundException('No relationship found with this user');
    }

    await this.prisma.friendship.delete({
      where: { id: friendship.id },
    });

    const message =
      friendship.status === 'accepted'
        ? 'Friend removed successfully'
        : 'Friend request cancelled successfully';

    this.logger.log(
      `[${getRequestId()}] Friendship removed userId=${userId} friendId=${friendId} status=${friendship.status}`,
    );

    return message;
  }

  async getFriendsList(userId: number) {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        status: 'accepted',
        OR: [{ requesterId: userId }, { receiverId: userId }],
      },
      include: {
        requester: {
          select: { id: true, username: true, avatarUrl: true, status: true },
        },
        receiver: {
          select: { id: true, username: true, avatarUrl: true, status: true },
        },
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
        requester: {
          select: { id: true, username: true, avatarUrl: true, status: true },
        },
      },
    });
  }
}
