import { Body, Controller, type INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsOptional, IsString } from 'class-validator';
import { crearValidacionGlobal } from './validacion-global';

class NotaDto {
  @IsString()
  texto!: string;

  @IsOptional()
  @IsString({ each: true })
  etiquetas?: string[];
}

@Controller('notas')
class NotasController {
  @Post()
  guardar(@Body() dto: NotaDto) {
    return dto;
  }
}

describe('validación global', () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ controllers: [NotasController] }).compile();
    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(crearValidacionGlobal());
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}/notas`;
  });

  afterAll(() => app.close());

  const enviar = (cuerpo: unknown) =>
    fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });

  it('guarda el texto clínico tal como llega, con < > & y comillas', async () => {
    const texto = 'FC < 100 lpm; F32.1 <episodio depresivo moderado>; 1 < 2 > 0 & "dosis" \'c/8h\'\n<script>x</script>';
    const etiquetas = ['<<doble>>', 'juan@example.com <juan@example.com>'];

    const respuesta = await enviar({ texto, etiquetas });

    expect(respuesta.status).toBe(201);
    expect(await respuesta.json()).toEqual({ texto, etiquetas });
  });

  it('sigue rechazando campos no permitidos y tipos inválidos, con errores por campo', async () => {
    const extra = await enviar({ texto: 'ok', rol: 'ADMIN' });
    expect(extra.status).toBe(400);

    const tipo = await enviar({ texto: 5 });
    expect(tipo.status).toBe(400);
    expect(await tipo.json()).toMatchObject({ errors: [{ field: 'texto', messages: [expect.any(String)] }] });
  });
});
