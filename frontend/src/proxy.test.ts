/** @jest-environment node */
import { NextRequest } from 'next/server';
import { config, proxy } from './proxy';

const origen = 'https://agenda.example';
const externo = 'https://externo.example';

describe('Validación de origen de las rutas con sesión', () => {
  it.each(['GET', 'HEAD', 'OPTIONS'])('permite el método seguro %s', (method) => {
    const solicitud = new NextRequest(`${origen}/admin`, { method, headers: { origin: externo } });
    expect(proxy(solicitud).status).toBe(200);
  });

  it.each<[Record<string, string>]>([
    [{ origin: externo }],
    [{ referer: `${externo}/admin` }],
    [{ origin: 'null' }],
    [{ origin: origen, referer: 'no-es-una-url' }],
  ])('rechaza el origen no permitido para escrituras: %j', async (headers) => {
    const solicitud = new NextRequest(`${origen}/admin`, { method: 'POST', headers });
    const respuesta = proxy(solicitud);
    expect(respuesta.status).toBe(403);
    expect(await respuesta.json()).toEqual({ error: 'Origen no permitido' });
  });

  it('permite escrituras del mismo origen y conserva el matcher de las rutas por rol', () => {
    const solicitud = new NextRequest(`${origen}/admin`, {
      method: 'PATCH', headers: { origin: origen, referer: `${origen}/admin/pacientes` },
    });
    expect(proxy(solicitud).status).toBe(200);
    expect(config.matcher).toEqual(['/admin/:path*', '/especialista/:path*', '/enfermero/:path*', '/auditor/:path*', '/portero/:path*']);
  });
});
