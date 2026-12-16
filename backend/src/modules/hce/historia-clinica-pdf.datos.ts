import type { Prisma } from '../../generated/prisma/client';
import { seccionesAdicionalesInclude } from './historia-clinica-pdf.secciones';

export const optometriaConsultaInclude = {
  ...seccionesAdicionalesInclude,
  paciente: {
    select: {
      nombres: true, apellidos: true, primerNombre: true, segundoNombre: true, primerApellido: true, segundoApellido: true,
      tipoIdentificacion: true, numeroIdentificacion: true, fechaNacimiento: true, genero: true, estadoCivil: true,
      telefono: true, direccion: true, parroquia: true, canton: true, provincia: true,
      tipoSeguro: true, nombreConvenio: true, grupoSanguineo: true, emergenciaNombre: true,
      emergenciaParentesco: true, emergenciaTelefono: true, alergias: true,
      antecedentes: {
        where: { activo: true },
        orderBy: [{ ambito: 'asc' }, { fecha: 'desc' }],
      },
      historialAlergias: { where: { activa: true } },
      habitos: true,
      vacunas: { orderBy: { fecha: 'asc' } },
    },
  },
  especialista: { select: {
    nombres: true, apellidos: true, primerNombre: true, segundoNombre: true, primerApellido: true, segundoApellido: true,
    especialidad: true, sede: true, codigoMsp: true,
  } },
  cita: { select: { fecha: true, horaInicio: true, horaFin: true, lugar: true } },
  diagnosticos: { orderBy: [{ esPrincipal: 'desc' }, { orden: 'asc' }] },
  prescripciones: true,
  pedidos: true,
  examenes: true,
  indicaciones: true,
  evoluciones: true,
  signosVitales: { orderBy: { createdAt: 'asc' } },
  optometriaInforme: true,
  firmas: { where: { tipo: 'CIERRE_HC' }, orderBy: { fechaFirma: 'desc' }, take: 1 },
} satisfies Prisma.ConsultaHCEInclude;
