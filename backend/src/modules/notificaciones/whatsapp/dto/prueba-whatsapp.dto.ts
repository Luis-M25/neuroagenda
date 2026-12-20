import { IsNotEmpty, IsObject, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class PruebaWhatsappDto {
  @Matches(/^\+?\d{8,15}$/, { message: 'El número debe tener entre 8 y 15 dígitos' })
  to: string;

  @IsString() @IsNotEmpty() @MaxLength(100)
  template: string;

  @IsOptional() @IsObject()
  params?: Record<string, string>;
}
