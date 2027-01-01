import { authFetch } from '../../shared/utils/authFetch';
import type { ActividadRecurrenteDiaSemana, EntrenamientoEstado, EntrenamientoTipo } from '../../shared/types/modelos.generado';

export type { EntrenamientoTipo };
export type DiaSemana = ActividadRecurrenteDiaSemana;

export type EntrenamientoResumen = {
  _id: string;
  fecha: string;
  duracionMinutos: number;
  lugar: string;
  tipo: EntrenamientoTipo;
  estado: EntrenamientoEstado;
  respuestas?: { voy: number; no_voy: number };
};

/** De acá salen solos los entrenamientos de las próximas semanas. */
export type HorarioFijo = {
  _id: string;
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
  lugar: string;
  /** Puede ir gente que no es del equipo: se ve en Public con día y horario. */
  abierto?: boolean;
  tipo: EntrenamientoTipo;
  hasta: string | null;
};

type Datos = { lugar: string; tipo: EntrenamientoTipo };
type DatosHorario = Datos & { horaInicio: string; horaFin: string; abierto: boolean };
const BASE = '/entrenamientos';

export const listarProximos = async (equipoId: string) => {
  const desde = new Date();
  desde.setHours(0, 0, 0, 0);
  const r = await authFetch<{ entrenamientos: EntrenamientoResumen[] }>(`${BASE}?equipo=${equipoId}&desde=${encodeURIComponent(desde.toISOString())}`);
  return r.entrenamientos.filter((e) => e.estado === 'programado').sort((a, b) => a.fecha.localeCompare(b.fecha));
};
export const listarHorarios = async (equipoId: string) =>
  (await authFetch<{ horarios: HorarioFijo[] }>(`${BASE}/horarios?equipo=${equipoId}`)).horarios;

export const crearEntrenamiento = (d: Datos & { equipo: string; fecha: string; duracionMinutos: number }) =>
  authFetch<{ convocados: number; aviso: string | null }>(BASE, { method: 'POST', body: d });
export const editarEntrenamiento = (id: string, cambios: Partial<Datos & { fecha: string; duracionMinutos: number; estado: EntrenamientoEstado }>) =>
  authFetch(`${BASE}/${id}`, { method: 'PUT', body: cambios });

export const crearHorarios = (d: DatosHorario & { equipo: string; dias: DiaSemana[]; hasta?: string }) =>
  authFetch(`${BASE}/horarios`, { method: 'POST', body: { ...d, zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone } });
export const editarHorario = (id: string, cambios: DatosHorario & { diaSemana: DiaSemana; hasta: string | null }) =>
  authFetch(`${BASE}/horarios/${id}`, { method: 'PUT', body: cambios });
export const terminarHorario = (id: string) => authFetch(`${BASE}/horarios/${id}`, { method: 'DELETE' });
