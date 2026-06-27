import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @Length(3, 20)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: 'username: alphanum, _ et - seulement',
  })
  username?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}
