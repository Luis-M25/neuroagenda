import { BadRequestException } from '@nestjs/common';
import { datosAlergia, datosIndicacion, fechaVacuna, filaAlergia, filaHabito, filaIndicacion, textoConsentimiento } from './registros-clinicos';

describe('registros clínicos de nombre y descripción', () => {
  it('no rellena tipo ni gravedad que nadie eligió', () => {
    expect(datosAlergia({ nombre: ' Polen ' })).toEqual({ nombre: 'Polen', descripcion: '', tipo: '', gravedad: '' });
    expect(datosIndicacion({ nombre: 'Reposo', descripcion: '48 h' })).toEqual({ nombre: 'Reposo', descripcion: '48 h', tipo: '' });
    expect(() => datosAlergia({ nombre: ' ', descripcion: '' })).toThrow(BadRequestException);
  });

  it('lee los registros antiguos sin mostrar los valores por defecto', () => {
    expect(filaAlergia({ descripcion: 'Penicilina', tipo: 'MEDICAMENTO', gravedad: 'LEVE' })).toEqual(['Penicilina', '']);
    expect(filaAlergia({ descripcion: 'Maní', tipo: 'ALIMENTO', gravedad: 'GRAVE' })).toEqual(['Maní', 'Grave · Alimento']);
    expect(filaIndicacion({ descripcion: 'Caminar', tipo: 'RECOMENDACION' })).toEqual(['Caminar', '']);
    expect(filaHabito({ tipo: 'TABACO', afirmativo: false })).toEqual(['Tabaco', 'No']);
    expect(filaHabito({ tipo: 'Camina a diario', afirmativo: true, observacion: '30 min' })).toEqual(['Camina a diario', '30 min']);
    expect(textoConsentimiento({ titulo: 'Terapia', tipo: 'INFORMADO', firmado: false })).toBe('Terapia');
  });

  it('admite vacunas pasadas y de hoy, nunca futuras', () => {
    const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
    expect(fechaVacuna('2015-06-30').toISOString()).toBe('2015-06-30T00:00:00.000Z');
    expect(fechaVacuna(hoy).toISOString().slice(0, 10)).toBe(hoy);
    for (const invalida of ['2999-01-01', '2020-02-30', '30/06/2015']) {
      expect(() => fechaVacuna(invalida)).toThrow(BadRequestException);
    }
  });
});
