import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const ESTADOS_PEDIDO = ['PENDIENTE', 'REALIZADO', 'ANULADO'] as const;

export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number];

export class ActualizarPedidoDto {
  @ApiPropertyOptional({ enum: ESTADOS_PEDIDO })
  @IsOptional()
  @IsIn(ESTADOS_PEDIDO)
  estado?: EstadoPedido;

  @ApiPropertyOptional({ description: 'Ruta interna del resultado, bajo /uploads/pedidos/' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  resultadoUrl?: string;
}
