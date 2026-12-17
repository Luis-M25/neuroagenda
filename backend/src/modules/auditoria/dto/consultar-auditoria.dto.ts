import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export class ConsultarAuditoriaDto {
  /** Id de paciente o de cuenta sobre la que se actuó. */
  @IsOptional() @IsString() @MaxLength(60)
  personaId?: string;

  /** Id de la cuenta que actuó. */
  @IsOptional() @IsString() @MaxLength(60)
  usuarioId?: string;

  /** Nombre, correo o documento de la persona afectada. */
  @IsOptional() @IsString() @MaxLength(100)
  afectado?: string;

  /** Nombre o correo de quien actuó. */
  @IsOptional() @IsString() @MaxLength(100)
  quien?: string;

  @IsOptional() @IsString() @MaxLength(80)
  accion?: string;

  @IsOptional() @IsString() @MaxLength(60)
  entidad?: string;

  @IsOptional() @Matches(DIA, { message: 'La fecha inicial debe tener el formato AAAA-MM-DD' })
  desde?: string;

  @IsOptional() @Matches(DIA, { message: 'La fecha final debe tener el formato AAAA-MM-DD' })
  hasta?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  pagina?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200)
  limite?: number;
}
