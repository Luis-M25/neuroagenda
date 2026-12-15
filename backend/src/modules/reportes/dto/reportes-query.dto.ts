import { Type } from 'class-transformer';
import {
  IsIn,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class DashboardQueryDto {
  @IsOptional()
  @Matches(DATE_PATTERN)
  @IsDateString({ strict: true })
  fecha?: string;

  @IsOptional()
  @Matches(DATE_PATTERN)
  @IsDateString({ strict: true })
  fechaInicio?: string;

  @IsOptional()
  @Matches(DATE_PATTERN)
  @IsDateString({ strict: true })
  fechaFin?: string;
}

export class PaginacionReporteDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;
}

export class RangoDiagnosticosDto {
  @Matches(DATE_PATTERN)
  @IsDateString({ strict: true })
  fechaInicio: string;

  @Matches(DATE_PATTERN)
  @IsDateString({ strict: true })
  fechaFin: string;
}

export class DiagnosticosPacienteQueryDto extends PaginacionReporteDto {
  @Matches(DATE_PATTERN)
  @IsDateString({ strict: true })
  fechaInicio: string;

  @Matches(DATE_PATTERN)
  @IsDateString({ strict: true })
  fechaFin: string;
}

export class FiltrosDiagnosticosDto extends RangoDiagnosticosDto {
  @IsOptional()
  @IsIn(['analitica', 'demografia'])
  modo?: 'analitica' | 'demografia';

  /** JSON con los diagnósticos elegidos: [[sistema, código, variante], ...]. Solo lo usa la demografía. */
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  diagnosticos?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  especialidad?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  especialistaId?: string;

  @IsOptional()
  @IsIn(['CIE10', 'DSM5'])
  sistemaFiltro?: 'CIE10' | 'DSM5';

  @IsOptional()
  @IsIn(['PRESUNTIVO', 'DEFINITIVO'])
  estado?: 'PRESUNTIVO' | 'DEFINITIVO';

  @IsOptional()
  @IsIn(['FIRMADA', 'SIN_FIRMAR'])
  firma?: 'FIRMADA' | 'SIN_FIRMAR';

  @IsOptional()
  @IsIn(['CIE10', 'DSM5'])
  sistema?: 'CIE10' | 'DSM5';

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  codigo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  variante?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  genero?: string;

  @IsOptional()
  @IsIn(['0-5', '6-11', '12-17', '18-29', '30-59', '60+', 'sin-dato'])
  grupoEtario?: string;

  @IsOptional()
  @IsIn(['PRINCIPAL', 'SECUNDARIO'])
  tipoDiagnostico?: string;

  @IsOptional()
  @IsIn(['dia', 'semana', 'mes', 'anio'])
  agrupacion?: 'dia' | 'semana' | 'mes' | 'anio';
}

export class PacientesPorDiagnosticoQueryDto extends FiltrosDiagnosticosDto {
  @IsOptional()
  @IsIn(['registros'])
  vista?: 'registros';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  registroId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER / 100)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;
}

export class OpcionesDiagnosticosQueryDto extends RangoDiagnosticosDto {
  @IsOptional()
  @IsIn(['filtros', 'buscar'])
  vista?: 'filtros' | 'buscar';

  @IsOptional()
  @IsIn(['CIE10', 'DSM5'])
  sistemaFiltro?: 'CIE10' | 'DSM5';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class DiagnosticosPdfQueryDto extends FiltrosDiagnosticosDto {
  @IsOptional()
  @IsIn(['analitica'])
  vista?: 'analitica';

  @IsOptional()
  @IsIn(['pdf', 'csv'])
  formato?: 'pdf' | 'csv';

  @IsOptional()
  @IsIn(['resumen', 'clinico', 'demografia', 'registros'])
  contexto?: 'resumen' | 'clinico' | 'demografia' | 'registros';

  @IsOptional()
  @IsIn(['edad', 'genero'])
  dimensionDemografica?: 'edad' | 'genero';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  buscarTabla?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  pacienteId?: string;
}

export class AsistenciasQueryDto extends PaginacionReporteDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  pacienteId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  estado?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'fechaInicio debe tener formato YYYY-MM-DD' })
  fechaInicio?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'fechaFin debe tener formato YYYY-MM-DD' })
  fechaFin?: string;
}

export class RegistroHcQueryDto extends PaginacionReporteDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  pacienteId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  especialidad?: string;

  @IsOptional()
  @IsIn(['FIRMADA', 'PENDIENTE'])
  estadoFirma?: 'FIRMADA' | 'PENDIENTE';

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'fechaInicio debe tener formato YYYY-MM-DD' })
  fechaInicio?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'fechaFin debe tener formato YYYY-MM-DD' })
  fechaFin?: string;
}

export class BuscarPacientesHcQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limit = 15;
}

export class ExportarReporteQueryDto {
  @IsIn([
    'no-asistidos',
    'citas-por-especialista',
    'dashboard',
    'asistencias-por-paciente',
    'registro-hc',
  ])
  tipo!:
    | 'no-asistidos'
    | 'citas-por-especialista'
    | 'dashboard'
    | 'asistencias-por-paciente'
    | 'registro-hc';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  especialidad?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  pacienteId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  estado?: string;

  @IsOptional()
  @IsIn(['FIRMADA', 'PENDIENTE'])
  estadoFirma?: 'FIRMADA' | 'PENDIENTE';

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'fechaInicio debe tener formato YYYY-MM-DD' })
  fechaInicio?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'fechaFin debe tener formato YYYY-MM-DD' })
  fechaFin?: string;
}
