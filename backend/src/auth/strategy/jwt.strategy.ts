import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from 'src/prisma/prisma.service';
import { JwtUserPayload } from '../interfaces/auth-request.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private prisma: PrismaService,
  ) {
    // By default, this extracts the token from the Authorization header:
    // Authorization: Bearer <your_token>
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      // Do not ignore expiration. Passport will throw an error if the token is expired.
      ignoreExpiration: false,
      // This guarantees the type is strictly 'string' (not 'string | undefined')
      // and crashes the app at startup if JWT_SECRET is missing from .env
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // This method is automatically called if the token signature is valid and not expired
  async validate(payload: { sub: number; email: string }): Promise<JwtUserPayload> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || user.anonymized) {
      throw new UnauthorizedException('User no longer exists or is anonymized');
    }

    // Whatever is returned here will be attached to the REQUEST object
    // You can then access it via req.user in the controller
    return {
      id: user.id,
      username: user.username,
    };
  }
}
