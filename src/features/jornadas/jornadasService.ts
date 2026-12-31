import { authFetch } from '../../shared/utils/authFetch';
import type { ResultadoSorteo } from '../arbitros/arbitrosService';
import type { RolPlanillero } from '../competencias/services/asignacionesPartidoService';

type Equipo = { _id: string; nombre: string };
/** Una sede de la jornada y las canchas que se usan. Sin canchas: una sola, sin nombre. */
export type Lugar = { sede: string | null; ubicacion: string; canchas: string[] };

/** Por qué está sin jugar: nunca tuvo fecha, pasó el día, se suspendió, o tiene fecha más adelante. */
export type Motivo = 'sin_fecha' | 'no_jugado' | 'suspendido' | 'con_fecha';

export type PartidoJornada = {
  _id: string;
  fecha: string;
  estado: 'programado' | 'en_juego' | 'finalizado' | 'suspendido' | 'cancelado';
  marcador: [number, number];
  local: Equipo | null;
  visitante: Equipo | null;
  competencia: { _id: string; nombre: string; modalidad: string | null; categoria: string | null };
  temporada: string | null;
  fase: { _id: string; nombre: string; conRegla: boolean } | null;
  etapa: string | null;
  /** La «Fecha 2» de su competencia, que no es la jornada. */
  numeroFecha: number | null;
  grupo: string | null;
  cancha: string | null;
  sede: string | null;
  ubicacion: string;
  /** Es de una competencia que maneja esta persona. */
  propio: boolean;
  motivo: Motivo;
  enJornada: string | null;
  personas: { usuarioId: string; nombre: string; rol: RolPlanillero; puesto: string; /** El que la puso, si fue un equipo. */ equipo: string | null }[];
  arbitran: (Equipo & { pide: number; anotados: number })[];
};

export type Jornada = {
  _id: string;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  lugares: Lugar[];
  minutosPorPartido: number;
  revision: number;
  sinAvisar: number;
  avisadaEn: string | null;
};
/** `nombre` es null si está oculta y es de otra organización. */
export type ActividadEnSede = { nombre: string | null; sede: string; fechaInicio: string; fechaFin: string };
export type DetalleJornada = { jornada: Jornada; programa: PartidoJornada[]; porJugar: PartidoJornada[]; hayMas: boolean; /** Otros partidos de ese día que pueden chocar. */ ocupado: PartidoJornada[]; /** LoD, talleres y eventos en las mismas sedes. */ actividades?: ActividadEnSede[] };

export type ResumenJornada = {
  _id: string;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  lugar: string;
  partidos: number;
  /** Sin contar los suspendidos ni los cancelados. */
  enPie: number;
  sinAvisar: number;
  jugados: number;
  sinPrincipal: number;
  categorias: { nombre: string; cantidad: number }[];
};
export type ListaJornadas = { sinFecha: number; atrasados: number; jornadas: ResumenJornada[] };

/** `desde`: qué lugar era antes, para que sus partidos lo sigan. */
export type DatosJornada = { nombre: string; fechaInicio: string; minutosPorPartido: number; lugares: (Lugar & { desde?: number | null })[] };

const RUTA = '/jornadas';
export const listarJornadas = (organizacionId: string) => authFetch<ListaJornadas>(`${RUTA}?organizacion=${organizacionId}`);
export const getJornada = (id: string) => authFetch<DetalleJornada>(`${RUTA}/${id}`);
export const crearJornada = (organizacion: string, datos: DatosJornada) => authFetch<{ _id: string }>(RUTA, { method: 'POST', body: { ...datos, organizacion } });
export const editarJornada = (id: string, datos: DatosJornada) => authFetch<DetalleJornada>(`${RUTA}/${id}`, { method: 'PUT', body: datos });
export const eliminarJornada = (id: string) => authFetch(`${RUTA}/${id}`, { method: 'DELETE' });
export const guardarPrograma = (id: string, revision: number, partidos: { partido: string; fecha: string; lugar: number; cancha: string | null }[]) =>
  authFetch<DetalleJornada>(`${RUTA}/${id}/programa`, { method: 'PUT', body: { revision, partidos } });
export const asignarPersona = (id: string, datos: { usuarioId: string; rol: RolPlanillero; partidos: string[] }) =>
  authFetch<DetalleJornada>(`${RUTA}/${id}/persona`, { method: 'PUT', body: datos });
export const sortearArbitros = (id: string, rehacer: boolean) => authFetch<ResultadoSorteo & { sinRegla: number }>(`${RUTA}/${id}/arbitros`, { method: 'POST', body: { rehacer } });
/** Suspende lo que falta jugar y avisa; con `reanudar`, lo vuelve a programar. */
export const suspenderJornada = (id: string, reanudar: boolean) => authFetch<{ partidos: number; equipos: number; arbitros: number }>(`${RUTA}/${id}/suspender`, { method: 'POST', body: { reanudar } });
export const avisarJornada = (id: string) => authFetch<{ equipos: number; arbitros: number }>(`${RUTA}/${id}/avisar`, { method: 'POST', body: {} });
