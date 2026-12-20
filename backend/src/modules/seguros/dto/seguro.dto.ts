import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateSeguroDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  nombre: string;

  @IsString() @IsNotEmpty() @MaxLength(60)
  tipo: string;

  @IsOptional() @IsString() @MaxLength(30)
  telefono?: string;

  @IsOptional() @IsString() @MaxLength(250)
  direccion?: string;
}

export class UpdateSeguroDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120)
  nombre?: string;

  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(60)
  tipo?: string;

  @IsOptional() @IsString() @MaxLength(30)
  telefono?: string;

  @IsOptional() @IsString() @MaxLength(250)
  direccion?: string;

  @IsOptional() @IsBoolean()
  activo?: boolean;
}
