import { ArrayNotEmpty, IsArray, IsBoolean, IsString, IsOptional, IsDateString, IsIn, IsNotEmpty, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateCitaEstadoDto {
  @IsString()
  estado: string;

  @IsOptional()
  @IsString()
  notaEspecialista?: string;

  @IsOptional()
  @IsString()
  motivoCancelacion?: string;

  @IsOptional()
  @IsString()
  @IsIn(['ADMIN', 'PACIENTE'])
  canceladaPor?: string;
}

export class ReagendarCitaDto {
  @IsDateString()
  fecha: string;

  @IsString()
  horaInicio: string;

  @IsString()
  horaFin: string;

  @IsOptional()
  @IsString()
  notasModificacion?: string;

  /** Otro especialista de la misma especialidad que atenderá la cita. */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  especialistaId?: string;

  /** Reagendamiento previo a suspender o bloquear: admite citas en espera o en atención. */
  @IsOptional()
  @IsBoolean()
  porBloqueo?: boolean;
}

export class ReagendarCitaEnLoteDto extends ReagendarCitaDto {
  @IsString()
  @IsNotEmpty()
  id: string;
}

export class ReagendarMasivoDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ReagendarCitaEnLoteDto)
  citas: ReagendarCitaEnLoteDto[];

  @IsOptional()
  @IsString()
  notasModificacion?: string;
}
