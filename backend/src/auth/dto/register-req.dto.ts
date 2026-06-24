import { IsEmail, IsString, MinLength, IsNotEmpty } from 'class-validator';

export class RegisterRequestDTO {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  username: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;
}
