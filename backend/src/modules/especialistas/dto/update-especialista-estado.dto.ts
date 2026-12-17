import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'La fecha debe tener el formato AAAA-MM-DD';

export class UpdateEspecialistaEstadoDto {
  @IsIn(['HABILITADO', 'DESHABILITADO', 'SUSPENDIDO_TEMPORAL'])
  estado: string;

  @IsOptional() @Matches(FECHA, { message: MENSAJE_FECHA }) @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  fechaInicioSuspension?: string;

  @IsOptional() @Matches(FECHA, { message: MENSAJE_FECHA }) @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  fechaFinSuspension?: string;

  /** Obligatorio para cancelar las citas pendientes. */
  @IsOptional() @IsString() @MaxLength(1000)
  motivo?: string;

  @IsOptional() @IsBoolean()
  cancelarCitas?: boolean;
}

export class CambiarEstadoGrupalDto extends UpdateEspecialistaEstadoDto {
  /** Ids de usuario de los especialistas, los mismos que usa `PATCH /especialistas/:id/estado`. */
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @IsString({ each: true })
  ids: string[];
}
