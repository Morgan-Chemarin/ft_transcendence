import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../../common/decorators/public-decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // Verify if decorator @Public() is on the route
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(), // Verify on method (e.g.: @Post('login'))
      context.getClass(),  // Verify on controller
    ]);

    if (isPublic) {
      return true; // JWT not needed
    }

    // Passport logic -> (call to JwtStrategy)
    return super.canActivate(context);
  }
}
