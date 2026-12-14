import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ReagendarMasivoDto } from './actions.dto';

it('acepta una lista de turnos para reagendar y valida los elementos', async () => {
  const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
  const metadata = { type: 'body', metatype: ReagendarMasivoDto } as const;
  const turno = { id: 'cita', fecha: '2099-01-12', horaInicio: '10:00', horaFin: '11:00' };
  await expect(pipe.transform({ citas: [turno] }, metadata)).resolves.toMatchObject({ citas: [turno] });
  await expect(pipe.transform({ citas: [] }, metadata)).rejects.toBeInstanceOf(BadRequestException);
  await expect(pipe.transform({ citas: [{ ...turno, horaInicio: 10 }] }, metadata)).rejects.toBeInstanceOf(BadRequestException);
});
