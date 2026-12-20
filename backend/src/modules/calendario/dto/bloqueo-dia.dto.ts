import { IsBoolean, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class BloquearDiaDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fecha: string;

  @IsString()
  @Matches(/\S/, { message: 'Indique el motivo del bloqueo' })
  @MaxLength(500)
  motivo: string;

  @IsOptional()
  @IsBoolean()
  cancelarCitas?: boolean;

  @IsOptional()
  @IsBoolean()
  reagendarCitas?: boolean;
}

export class ActualizarBloqueoDiaDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  motivo?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
