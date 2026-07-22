import {
  Controller,
  Post,
  Body,
  Res,
  Req,
  UnauthorizedException,
  Get,
  HttpCode,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Response, Request } from 'express';
import { AuthService } from './auth.service';
import type { GoogleProfile } from './strategy/google.strategy';
import { RegisterRequestDTO } from './dto/register-req.dto';
import { LoginRequestDTO } from './dto/login-req.dto';
import { ConfigService } from '@nestjs/config';
import { Public } from '../common/decorators/public-decorator';
// Importing the interface forces TS to load the declaration merging
import './interfaces/auth-request.interface';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Controller('auth')
export class AuthController {
  /* Non-httpOnly companion cookie: lets the frontend know a session *might*
     exist (same lifetime as the refresh token) without ever exposing the
     refresh token itself, so it can skip calling /auth/refresh when there is
     clearly nothing to refresh (never logged in, or past the 7-day expiry). */
  private static readonly SESSION_HINT_COOKIE = 'hasSession';

  constructor(
    private authService: AuthService,
    private configService: ConfigService,
  ) {}

  private setSessionCookies(
    res: Response,
    refreshToken: string,
    sameSite: 'strict' | 'lax' = 'strict',
  ) {
    const duration = this.configService.get('JWT_REFRESH_EXPIRATION_IN_DAYS');
    const maxAge = (duration as number) * 24 * 60 * 60 * 1000;
    const secure = process.env.NODE_ENV === 'production';

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      sameSite,
      secure,
      maxAge,
    });
    res.cookie(AuthController.SESSION_HINT_COOKIE, '1', {
      httpOnly: false,
      sameSite,
      secure,
      maxAge,
    });
  }

  private clearSessionCookies(res: Response) {
    res.clearCookie('refreshToken');
    res.clearCookie(AuthController.SESSION_HINT_COOKIE);
  }

  @Get('me')
  async me(@Req() req: Request) {
    console.log('user:', req.user);
    return { user: req.user };
  }

  @Public() // No JWT needed
  @Post('register')
  register(@Body() dto: RegisterRequestDTO) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  verifyEmail(@Body() body: { token: string }) {
    return this.authService.verifyEmail(body.token);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  async requestPasswordReset(@Body() dto: ForgotPasswordDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.password);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginRequestDTO,
    @Res({ passthrough: true })
    res: Response /* "passthrough" let NestJS handle JSON  */,
  ) {
    /* Authenticate and get both tokens (Access for Auth, Refresh for persistence) */
    const result = await this.authService.login(dto);

    this.setSessionCookies(res, result.refreshToken);

    /* Extract refreshToken from datas to keep client-side unaware */
    const { refreshToken, ...publicData } = result;

    return publicData;
  }

  @Public() // User haven´t his new accessToken
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    /* Retrieve the token from the protected cookie */
    const refreshToken = req.cookies['refreshToken'];

    if (!refreshToken) {
      throw new UnauthorizedException('No refresh token');
    }

    /* The service verifies the token, rotates it for security, abd returns new tokens */
    try {
      const tokens = await this.authService.refreshToken(refreshToken);

      /* Update cookies with the new refresh token */
      this.setSessionCookies(res, tokens.refreshToken);
      return { accessToken: tokens.accessToken };
    } catch (error) {
      this.clearSessionCookies(res);
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  @Public()
  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleAuth() {}

  @Public()
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const googleUser = req.user as unknown as GoogleProfile;
    const user = await this.authService.validateGoogleUser(googleUser);
    const tokens = await this.authService.issueSession(
      user.id,
      user.email || '',
      user.username,
    );

    this.setSessionCookies(res, tokens.refreshToken, 'lax');

    const rawUrl =
      this.configService.get<string>('FRONTEND_URL') || 'localhost:5173';
    const frontendUrl = rawUrl.startsWith('http') ? rawUrl : `http://${rawUrl}`;
    res.redirect(`${frontendUrl}/?oauth=success`);
  }

  @Public() // User haven´t his new accessToken
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken) {
      await this.authService.logoutDevice(refreshToken);
    }

    this.clearSessionCookies(res);
    return { message: `See you soon !` };
  }

  @Post('logout-all')
  @HttpCode(200)
  async logoutAll(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!req.user) {
      throw new UnauthorizedException('User not authenticated');
    }

    await this.authService.logoutAll(req.user.id);

    this.clearSessionCookies(res);
    return { message: `Logged out from all devices, ${req.user.username}!` };
  }
}
