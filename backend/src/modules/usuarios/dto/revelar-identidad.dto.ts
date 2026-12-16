import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class RevelarIdentidadDto {
  @IsString() @IsNotEmpty({ message: 'Contrasena requerida' }) @MaxLength(200)
  password: string;

  @IsOptional() @IsString() @MaxLength(500)
  motivo?: string;
}
