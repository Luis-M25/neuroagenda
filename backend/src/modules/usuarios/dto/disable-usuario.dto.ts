import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DisableUsuarioDto {
  @ApiProperty({ description: 'Deshabilitar (true) o habilitar (false)' })
  @IsBoolean()
  disable: boolean;

  /** Al deshabilitar a un especialista, cancela sus citas pendientes; exige `motivo`. */
  @IsOptional() @IsBoolean()
  cancelarCitas?: boolean;

  @IsOptional() @IsString() @MaxLength(500)
  motivo?: string;
}
