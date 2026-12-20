import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IsStrongPassword } from '../../../common/validators/password-strength.validator';

export class ResetPasswordDto {
  @ApiProperty({ description: 'Nueva contraseña', minLength: 8 })
  @IsString()
  @IsStrongPassword()
  password: string;
}
