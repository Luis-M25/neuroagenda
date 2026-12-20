import { IsBoolean, IsString, Matches, MaxLength } from 'class-validator';

export class MedicamentoCatalogoDto {
  @IsString() @Matches(/\S/) @MaxLength(100) medicamento: string;
  @IsString() @Matches(/\S/) @MaxLength(80) formaFarmaceutica: string;
  @IsString() @Matches(/\S/) @MaxLength(80) concentracion: string;
  @IsString() @Matches(/\S/) @MaxLength(80) via: string;
  @IsString() @MaxLength(16) cantidad: string;
}

export class EstadoMedicamentoDto {
  @IsBoolean() activo: boolean;
}
