import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto.js';

// service for GDPR : we want to provide GET / PATCH / DELETE

@Injectable()
export class GdprService {
  constructor(private readonly prisma: PrismaService) {}

  //helper to get user or 404
  private async getUserOr404(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  // GET : we want to get all infos we have about the user requesting
  async exportData(id: number) {
    await this.getUserOr404(id);
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        gamesAsWhite: true,
        gamesAsBlack: true,
      },
      //if we change schemes and add more personal infos we should extend this
    });

    //we don't want to share passwordHash : it's our data, not user one
    //we should not share secret in clear, so even give the password is not a good idea
    // about the ! : if user is null, we will have an error : "Cannot destructure property of null".
    const { passwordHash, ...safe } = user!;
    return {
      exportedAt: new Date().toISOString(),
      user: safe,
    };
    //we destructued User, separating the passwordHash and the data we want to give
  }
}
