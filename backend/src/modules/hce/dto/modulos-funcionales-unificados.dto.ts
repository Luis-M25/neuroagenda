import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { SaveOcupacionEscolaridadDto } from './hce-funcionales.dto';

export class GuardarHistorialOcupacionalDto extends SaveOcupacionEscolaridadDto {
  @IsInt() @Min(0) version: number;
  @IsOptional() @IsString() historialOcupacional?: string;
  @IsOptional() @IsString() perfilOcupacional?: string;
  @IsOptional() @IsBoolean() agregarEntrada?: boolean;
}

export class GuardarActividadUnificadaDto {
  @IsInt() @Min(0) version: number;
  @IsString() texto: string;
}
