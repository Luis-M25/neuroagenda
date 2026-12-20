import { filtrarDiagnosticosPrevios } from './diagnosticos-previos';
import type { HistorialDiagnostico } from '@/lib/api/hce.api';

function diagnostico(id: string, consultaId: string): HistorialDiagnostico {
  return {
    id,
    codigo: 'A00.9',
    sistema: 'CIE10',
    estado: 'DEFINITIVO',
    descripcion: 'Cólera no especificado',
    fecha: '2026-11-24T12:00:00.000Z',
    consultaId,
    especialidad: 'Terapia Ocupacional',
    especialista: 'Gabriela Guzmán',
    esMio: true,
  };
}

describe('filtrarDiagnosticosPrevios', () => {
  const historial = [diagnostico('d-1', 'consulta-actual'), diagnostico('d-2', 'consulta-anterior')];

  it('sin consulta abierta devuelve todo el historial', () => {
    expect(filtrarDiagnosticosPrevios(historial, null).map((d) => d.id)).toEqual(['d-1', 'd-2']);
  });

  it('excluye los diagnósticos de la consulta abierta', () => {
    expect(filtrarDiagnosticosPrevios(historial, 'consulta-actual').map((d) => d.id)).toEqual(['d-2']);
  });

  it('devuelve una lista vacía cuando solo hay diagnósticos de la consulta abierta', () => {
    expect(filtrarDiagnosticosPrevios([diagnostico('d-1', 'consulta-actual')], 'consulta-actual')).toEqual([]);
  });
});
