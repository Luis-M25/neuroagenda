import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const TIPOS_IDENTIFICACION_PASANTE = ['CEDULA', 'PASAPORTE'] as const;

export class CreatePasanteDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  nombres: string;

  @IsString() @IsNotEmpty() @MaxLength(120)
  apellidos: string;

  @IsIn(TIPOS_IDENTIFICACION_PASANTE, { message: 'El tipo de identificación debe ser CEDULA o PASAPORTE' })
  tipoIdentificacion: string;

  @IsString() @IsNotEmpty() @MaxLength(20)
  numeroIdentificacion: string;
}

/** Solo estos campos se pueden editar: el especialista dueño del pasante no cambia por esta vía. */
export class UpdatePasanteDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120)
  nombres?: string;

  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120)
  apellidos?: string;

  @IsOptional() @IsIn(TIPOS_IDENTIFICACION_PASANTE, { message: 'El tipo de identificación debe ser CEDULA o PASAPORTE' })
  tipoIdentificacion?: string;

  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(20)
  numeroIdentificacion?: string;

  @IsOptional() @IsBoolean()
  activo?: boolean;
}
