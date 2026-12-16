import { join, resolve } from 'node:path';
import { raizUploads, rutaPdfConsulta } from './deposito-hce';

describe('raíz de los archivos subidos', () => {
  const original = process.env.UPLOADS_DIR;
  afterEach(() => {
    if (original === undefined) delete process.env.UPLOADS_DIR;
    else process.env.UPLOADS_DIR = original;
  });

  it('usa UPLOADS_DIR para que las rutas no dependan de la versión desplegada', () => {
    process.env.UPLOADS_DIR = join('srv', 'compartido', 'uploads');
    expect(raizUploads()).toBe(resolve('srv', 'compartido', 'uploads'));
    expect(rutaPdfConsulta('c1')).toBe(resolve('srv', 'compartido', 'uploads', 'hce', 'c1.pdf'));
  });

  it('sin la variable conserva la carpeta uploads del directorio de trabajo', () => {
    delete process.env.UPLOADS_DIR;
    expect(rutaPdfConsulta('c1')).toBe(join(process.cwd(), 'uploads', 'hce', 'c1.pdf'));
  });
});
