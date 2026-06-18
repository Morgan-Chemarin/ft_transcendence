import {
  Controller,
  Post,
  Body,
  Res,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response, Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterRequestDTO } from './dto/register-req.dto';
import { LoginRequestDTO } from './dto/login-req.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterRequestDTO) {
    return this.authService.register(dto);
  }

  @Post('login')
  async login(
    @Body() dto: LoginRequestDTO,
    @Res({ passthrough: true }) res: Response, // "passthrough" let NestJS handle JSON 
  ) {
    // Authenticate and get both tokens (Access for Auth, Refresh for persistence)
    const result = await this.authService.login(dto);

    // The refresh token is stored in a cookie.
    // httpOnly: true -> Prevents JS from reading this cookie, blocking XSS based attacks.
    // sameSite: 'strict' -> Ensures the cookie is only sent for requests to our domain, blocking CSRF.
    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // Expire in 7 days
    });

    // 3. Extract refreshToken from datas to keep client-side unaware
    const { refreshToken, ...publicData } = result;

    return publicData;
  }

  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Retrieve the token from the protected cookie
    const refreshToken = req.cookies['refreshToken'];

    if (!refreshToken) {
      throw new UnauthorizedException('No refresh token');
    }

    // The service verifies the token, rotates it for security, abd returns new tokens
    const tokens = await this.authService.refreshToken(refreshToken);

    // Update cookie with the new refresh token
    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return { accessToken: tokens.accessToken };
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    // Remove the cookie from the browser and invalidate the token in our db
    res.clearCookie('refreshToken');
    return { message: 'Disconnected' };
  }
}
