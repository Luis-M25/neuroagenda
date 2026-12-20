interface DatosCampo {
  type?: string;
  maxLength?: number;
  name?: string;
  id?: string;
  placeholder?: string;
  autoComplete?: string;
}

const tiposTexto = new Set(['text', 'email', 'search', 'tel', 'url', 'password']);

export function admiteContador(type = 'text') {
  return tiposTexto.has(type);
}

export function limiteTexto(campo: DatosCampo, multilinea = false) {
  if (campo.maxLength !== undefined && campo.maxLength >= 0) return campo.maxLength;
  const pista = `${campo.name ?? ''} ${campo.id ?? ''} ${campo.placeholder ?? ''} ${campo.autoComplete ?? ''}`
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (campo.type === 'password' || /password|contrasena/.test(pista)) return 256;
  if (campo.type === 'email' || /email|correo electronico/.test(pista)) return 254;
  if (campo.type === 'url' || /\burl\b/.test(pista)) return 2048;
  if (campo.type === 'search' || /buscar|busqueda/.test(pista)) return 120;
  if (campo.type === 'tel' || /telefono|celular/.test(pista)) return 20;
  if (/numeroidentificacion/.test(pista)) return 24;
  if (/codigoalfabetico/.test(pista)) return 3;
  if (/yyyy-mm-dd/.test(pista)) return 10;
  if (/\b120\/80\b/.test(pista)) return 7;
  if (/codigo cie-10/.test(pista)) return 20;
  if (/direccion/.test(pista)) return 300;
  if (multilinea) return 5000;
  if (/nombre|apellido|parentesco/.test(pista)) return 150;
  return 250;
}

export function limiteIdentificacion(tipo?: string) {
  if (tipo === 'CEDULA') return 10;
  if (tipo === 'RUC') return 13;
  if (tipo === 'PASAPORTE') return 20;
  return 24;
}
