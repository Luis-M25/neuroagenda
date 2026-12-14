import { ArrayNotEmpty, IsArray, IsString, IsOptional, IsDateString, IsIn, IsNotEmpty, ValidateNested } from 'class-validator';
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
