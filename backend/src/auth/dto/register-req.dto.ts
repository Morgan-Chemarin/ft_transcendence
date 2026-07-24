import {
  IsEmail,
  IsString,
  IsNotEmpty,
  Matches,
  MaxLength,
  Length,
} from 'class-validator';

export class RegisterRequestDTO {
  @IsNotEmpty()
  @IsString()
  @Length(3, 20)
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'Username can only contain letters, numbers, "_" and "-".',
  })
  username: string;

  @IsNotEmpty()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsNotEmpty()
  @IsString()
  @Length(12, 128)
  password: string;
}
