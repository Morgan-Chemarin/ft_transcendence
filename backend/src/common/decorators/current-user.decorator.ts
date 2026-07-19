import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtUserPayload } from 'src/auth/interfaces/auth-request.interface';

export const CurrentUser = createParamDecorator(
  (data: keyof JwtUserPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as JwtUserPayload;

    // @CurrentUser('id') renvoie juste l'id
    // @CurrentUser() ça renvoie tout l'objet user
    return data ? user?.[data] : user;
  }
);