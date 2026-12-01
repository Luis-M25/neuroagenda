import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsString, Matches, MaxLength } from 'class-validator';

export class RegistrarExamenesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(26)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  @Matches(/\S/, { each: true })
  nombres: string[];
}
