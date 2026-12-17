import { IsString, IsOptional, IsBoolean, IsDateString, MaxLength } from 'class-validator';

export class CreateFeriadoDto {
  @IsDateString()
  fecha: string;

  @IsString()
  nombre: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  /** Cancela las citas pendientes de ese día; exige `motivo`. */
  @IsOptional()
  @IsBoolean()
  cancelarCitas?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  motivo?: string;
}
