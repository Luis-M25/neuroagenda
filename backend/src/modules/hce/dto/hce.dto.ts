import { IsString, IsOptional, IsBoolean, IsInt, IsNumber, IsDateString, IsArray, IsIn, ArrayUnique, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { RegionExamenDto } from './region-examen.dto';
import type { RegionExamen } from '../examen-fisico';

export class CreateConsultaDto {
  @IsString()
  pacienteId: string;

  @IsOptional()
  @IsString()
  citaId?: string;

  @IsString()
  especialistaId: string;

  @IsOptional()
  @IsString()
  motivoConsulta?: string;

  @IsOptional()
  @IsString()
  enfermedadActual?: string;

  @IsOptional()
  @IsString()
  tiempoEvolucion?: string;

  @IsOptional()
  @IsString()
  tratamientosPrevios?: string;
}

export class AddDiagnosticoDto {
  @IsOptional()
  @IsString()
  codigoCIE10?: string;

  @IsOptional()
  @IsString()
  codigo?: string;

  @IsString()
  descripcion: string;

  @IsOptional()
  @IsString()
  tipo?: string;

  @IsOptional()
  @IsBoolean()
  esPrincipal?: boolean;

  @IsOptional()
  @IsInt()
  orden?: number;

  @IsOptional()
  @IsIn(['CIE10', 'DSM5'])
  sistema?: string;

  @IsOptional()
  @IsIn(['PRESUNTIVO', 'DEFINITIVO'])
  estado?: string;

  @IsOptional()
  @IsString()
  observacion?: string;
}

export class AddPrescripcionDto {
  @IsString()
  medicamento: string;

  @IsString()
  dosis: string;

  @IsOptional()
  @IsString()
  via?: string;

  @IsString()
  frecuencia: string;

  @IsOptional()
  @IsString()
  duracion?: string;

  @IsOptional()
  @IsString()
  indicaciones?: string;
}

export class AddEvolucionDto {
  @IsOptional()
  @IsString()
  nota?: string;

  @IsOptional()
  @IsString()
  subjetivo?: string;

  @IsOptional()
  @IsString()
  objetivo?: string;

  @IsOptional()
  @IsString()
  analisis?: string;

  @IsOptional()
  @IsString()
  plan?: string;
}

export class AddPedidoDto {
  @IsString()
  tipo: string;

  @IsString()
  descripcion: string;

  @IsOptional()
  @IsBoolean()
  urgente?: boolean;
}

export class AddIndicacionDto {
  @IsOptional() @IsString() nombre?: string;
  @IsOptional() @IsString() tipo?: string;
  @IsOptional() @IsString() descripcion?: string;
}

export class AddSignoVitalDto {
  @IsOptional()
  @IsString()
  presionArterial?: string;

  @IsOptional()
  @IsNumber()
  frecuenciaCardiaca?: number;

  @IsOptional()
  @IsNumber()
  temperatura?: number;

  @IsOptional()
  @IsNumber()
  peso?: number;

  @IsOptional()
  @IsNumber()
  talla?: number;

  @IsOptional()
  @IsNumber()
  imc?: number;

  @IsOptional()
  @IsInt()
  dolorEVA?: number;

  @IsOptional()
  @IsString()
  observaciones?: string;

  @IsOptional()
  @IsString()
  consultaId?: string;
}

export class AddVacunaDto {
  @IsString()
  nombre: string;

  @IsDateString()
  fecha: string;

  @IsOptional()
  @IsString()
  dosis?: string;

  @IsOptional()
  @IsString()
  lote?: string;

  @IsOptional()
  @IsString()
  aplicadoPor?: string;

  @IsOptional()
  @IsString()
  observacion?: string;
}

export class AddAlergiaDto {
  @IsOptional() @IsString() nombre?: string;
  @IsOptional() @IsString() descripcion?: string;
  @IsOptional() @IsString() tipo?: string;
  @IsOptional() @IsString() gravedad?: string;
}

export class AddHabitoDto {
  @IsString()
  tipo: string;

  @IsOptional()
  @IsBoolean()
  afirmativo?: boolean;

  @IsOptional()
  @IsString()
  cantidad?: string;

  @IsOptional()
  @IsString()
  desde?: string;

  @IsOptional()
  @IsString()
  observacion?: string;
}

export class UpdateConsultaDto {
  @IsOptional() @IsArray() @ArrayUnique((fila: RegionExamen) => fila?.region) @ValidateNested({ each: true }) @Type(() => RegionExamenDto) efRegiones?: RegionExamen[];
  @IsOptional() @IsString() motivoConsulta?: string;
  @IsOptional() @IsString() enfermedadActual?: string;
  @IsOptional() @IsString() evaluacionClinica?: string;
  @IsOptional() @IsString() tiempoEvolucion?: string;
  @IsOptional() @IsString() tratamientosPrevios?: string;
  @IsOptional() @IsString() observaciones?: string;
  @IsOptional() @IsString() tipoConsulta?: string;
  @IsOptional() @IsString() condicionConsulta?: string;
  @IsOptional() @IsString() formaConsulta?: string;
  @IsOptional() @IsString() tipoAtencion?: string;
}

export class UpdateModulosDto {
  @IsArray()
  modulos: { modulo: string; habilitado: boolean; orden?: number }[];
}
