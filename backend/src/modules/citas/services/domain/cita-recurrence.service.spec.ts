import { Test, TestingModule } from '@nestjs/testing';
import { CitaRecurrenceService } from './cita-recurrence.service';
import { CitaConflictsService } from './cita-conflicts.service';
import { parseEcDate } from '../../../../common/utils/date-ec.utils';

describe('CitaRecurrenceService', () => {
  let service: CitaRecurrenceService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitaRecurrenceService,
        { provide: CitaConflictsService, useValue: { validarConflictos: jest.fn() } },
      ],
    }).compile();

    service = module.get<CitaRecurrenceService>(CitaRecurrenceService);
  });

  it('no genera ocurrencias después de la fecha final', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'recurrente' });
    await service.generarCitasRecurrentes(
      { fecha: parseEcDate('2026-11-30'), horaInicio: '09:00', horaFin: '10:00' } as any,
      { recurrenciaFechaFin: '2026-12-07' } as any, [1], { cita: { create } } as any,
    );
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].data.fecha).toEqual(parseEcDate('2026-12-07'));
  });
});
