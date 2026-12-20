import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

export class CitaFiltersDto {
  @IsOptional() @IsDateString() @Matches(/^\d{4}-\d{2}-\d{2}$/) fechaInicio?: string;
  @IsOptional() @IsDateString() @Matches(/^\d{4}-\d{2}-\d{2}$/) fechaFin?: string;
  @IsOptional() @IsString() especialistaId?: string;
  @IsOptional() @IsString() pacienteId?: string;
  @IsOptional() @IsString() estado?: string;
  @IsOptional() @IsString() especialidad?: string;
  @IsOptional() @IsString() searchPaciente?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pagina?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) limite?: number;
}
