import { grupoEtarioHce } from './grupo-etario-hce';

describe('grupo etario de HCE', () => {
  const nacimiento = new Date('2008-11-30');

  it('considera niño hasta el último instante antes de los 18 en Ecuador', () => {
    expect(grupoEtarioHce(nacimiento, new Date('2026-11-30T04:59:59.999Z'))).toBe('NINO');
    expect(grupoEtarioHce(nacimiento, new Date('2026-11-30T05:00:00.000Z'))).toBe('ADULTO');
  });

  it('considera niño a un recién nacido', () => {
    expect(grupoEtarioHce(new Date('2026-11-30'), new Date('2026-11-30T05:00:00Z'))).toBe('NINO');
  });
});
