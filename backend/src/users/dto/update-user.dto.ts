import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @Length(3, 20)
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'Username can only contain letters, numbers, "_" and "-".',
  })
  username?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}
