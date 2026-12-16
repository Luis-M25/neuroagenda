import { ArrayMaxSize, IsArray, IsString } from 'class-validator';

export class ActualizarPermisosRolDto {
  @IsArray() @ArrayMaxSize(500) @IsString({ each: true })
  permisoIds: string[];
}
