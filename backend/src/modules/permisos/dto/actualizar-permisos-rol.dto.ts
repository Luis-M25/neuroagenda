import { ArrayMaxSize, ArrayUnique, IsArray, IsNotEmpty, IsString } from 'class-validator';

export class ActualizarPermisosRolDto {
  @IsArray() @ArrayMaxSize(500) @ArrayUnique() @IsString({ each: true }) @IsNotEmpty({ each: true })
  permisoIds: string[];
}
