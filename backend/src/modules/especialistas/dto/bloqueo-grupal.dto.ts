import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'La fecha debe tener el formato AAAA-MM-DD';

/** Datos de un bloqueo grupal. Crear y editar envían los mismos campos. */
export class BloqueoGrupalDto {
  @IsString() @IsNotEmpty() @MaxLength(200)
  nombre: string;

  @IsOptional() @IsString() @MaxLength(1000)
  descripcion?: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @IsString({ each: true })
  especialistaIds: string[];

  @Matches(FECHA, { message: MENSAJE_FECHA }) @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  fechaInicio: string;

  @IsOptional() @Matches(FECHA, { message: MENSAJE_FECHA }) @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  fechaFin?: string;

  /** Cancela las citas pendientes del rango al guardar el bloqueo; exige un motivo en `descripcion`. */
  @IsOptional() @IsBoolean()
  cancelarCitas?: boolean;
}
