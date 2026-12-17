import { IsBoolean, IsIn, IsString, ValidateIf } from 'class-validator';
import { REGIONES_ANTERIORES, REGIONES_EXAMEN } from '../examen-fisico';

export class RegionExamenDto {
  @IsIn([...REGIONES_EXAMEN, ...REGIONES_ANTERIORES])
  region: string;

  @ValidateIf((_, valor) => valor !== null)
  @IsBoolean()
  conPatologia: boolean | null;

  @IsString()
  descripcion: string;
}
