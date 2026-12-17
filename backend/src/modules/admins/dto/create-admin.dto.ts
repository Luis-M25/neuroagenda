import { IsString, IsEmail, IsOptional, IsIn } from 'class-validator';
import { IsStrongPassword } from '../../../common/validators/password-strength.validator';
import { OmitType, PartialType } from '@nestjs/swagger';
import { ROLES_DE_ACCESO, type RolDeAcceso } from '../acceso-cuenta';

export class CreateAdminDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsStrongPassword()
  password: string;

  @IsString()
  nombres: string;

  @IsString()
  apellidos: string;

  @IsString()
  tipoIdentificacion: string;

  @IsString()
  numeroIdentificacion: string;

  @IsString()
  telefono: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsString()
  fotoUrl?: string;

  /** Qué podrá hacer la cuenta. Elegirlo exige `gestionar_permisos`; por defecto, Admisión. */
  @IsOptional()
  @IsIn(ROLES_DE_ACCESO)
  rolAcceso?: RolDeAcceso;
}

export class UpdateAdminDto extends PartialType(OmitType(CreateAdminDto, ['password'])) {}
