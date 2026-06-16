import { IsEmail, IsString, MinLength, IsNotEmpty } from 'class-validator';

export class RegisterRequestDTO {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;
}
