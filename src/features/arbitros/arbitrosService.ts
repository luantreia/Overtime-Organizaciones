import { authFetch } from '../../shared/utils/authFetch';
import type { RolPlanillero } from '../competencias/services/asignacionesPartidoService';

/** Cuánta gente pone un equipo en un puesto. */
export type PuestoPedido = { rol: RolPlanillero; cantidad: number };

export type PartidoPorCubrir = {
  _id: string;
  fecha: string;
  estado: 'programado' | 'en_juego';
  local: string | null;
  visitante: string | null;
  competencia: string | null;
  sede: string | null;
  cancha: string | null;
  fase: string | null;
  personas: { rol: RolPlanillero; puesto: string; nombre: string }[];
  equipos: { nombre: string; pide: number; anotados: number; principal: boolean }[];
  avisos: string[];
};

export type PersonaArbitro = { miembroId: string; usuarioId: string; nombre: string; roles: string[]; proximos: number; dirigidos: number; enMesa: number };

export type PaginaArbitros = {
  /** Sólo quien administra la organización suma gente. */
  puedeSumar: boolean;
  personas: PersonaArbitro[];
  postulaciones: { miembroId: string; nombre: string; desde: string }[];
  partidos: PartidoPorCubrir[];
  hayMas: boolean;
  sinFecha: number;
};

export const getArbitros = (organizacionId: string) => authFetch<PaginaArbitros>(`/arbitros/organizacion/${organizacionId}`);

export const responderPostulacion = (organizacionId: string, miembroId: string, acepta: boolean) =>
  authFetch(`/arbitros/organizacion/${organizacionId}/postulaciones/${miembroId}`, { method: 'POST', body: { acepta } });

export type Designacion = { _id: string; equipo: { _id: string; nombre: string } | null; puestos: PuestoPedido[] };
export const getDesignaciones = (partidoId: string) => authFetch<Designacion[]>(`/asignaciones-partido/designaciones/${partidoId}`);

export type ResultadoSorteo = { cubiertos: number; sinCubrir: number; sinCambios: number; porDefinir: number };
export const sortearEquipos = (fase: string, rehacer: boolean) =>
  authFetch<ResultadoSorteo>('/asignaciones-partido/designaciones/sorteo', { method: 'POST', body: { fase, rehacer } });

const partidos = (n: number) => `${n} ${n === 1 ? 'partido' : 'partidos'}`;
export const contarSorteo = (r: ResultadoSorteo): string => [
  r.cubiertos ? `${partidos(r.cubiertos)} con equipos designados.` : 'No hubo partidos nuevos para sortear.',
  r.sinCubrir ? `${partidos(r.sinCubrir)} sin cubrir: no alcanzan los equipos libres o ya hay gente en esos puestos.` : '',
  r.sinCambios ? `${partidos(r.sinCambios)} quedaron como estaban.` : '',
  r.porDefinir ? `${partidos(r.porDefinir)} esperan que se definan los equipos.` : '',
].filter(Boolean).join(' ');
