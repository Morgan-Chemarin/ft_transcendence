import { Controller, Post, Body } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterRequestDTO } from './dto/register-req.dto';
import { LoginRequestDTO } from './dto/login-req.dto';
import { LoginResponseDTO } from './dto/login-res.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterRequestDTO) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginRequestDTO): Promise<LoginResponseDTO> {
    return this.authService.login(dto);
  }
}
