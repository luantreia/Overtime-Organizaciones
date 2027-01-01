import { authFetch } from '../../../shared/utils/authFetch';
import type { FormatoLiga, PedidoAlta } from '../altaGuiada/reglas';
import type { PedidoEdicion } from '../altaGuiada/edicion';

/** `afiliado`: pertenece a la organización, así que entra directo aunque no haya jugado. */
export type EquipoOpcion = { _id: string; nombre: string; escudo?: string; verificado?: boolean; afiliado?: boolean };
export type TipoFase = 'grupo' | 'liga' | 'playoff' | 'promocion' | 'otro';

export type TemporadaAnterior = {
  _id: string;
  nombre: string;
  fases: { nombre: string; tipo: TipoFase }[];
  preguntaClasificados: boolean;
  clasifican: number;
  /** El torneo del que salen las divisiones, si su tabla todavía puede cambiar. */
  tablaAbierta?: string | null;
  /** Con reglas de ascenso trae el motivo. `aDefinir`: falta la promoción; `zona` es donde estaba. */
  equipos: { equipo: string; zona: string | null; cambio: 'asciende' | 'desciende' | null; motivo?: string; aDefinir?: boolean }[];
};

export type DatosAlta = {
  competencia: { _id: string; nombre?: string; modalidad?: string; categoria?: string };
  /** Nombres ya usados, para no repetirlos. */
  temporadas: string[];
  anterior: TemporadaAnterior | null;
  /** Los que entran directo: ya jugaron la liga o están afiliados a la organización. */
  equipos: EquipoOpcion[];
};

/** Para armar otra edición de una competencia con varias categorías. */
export type DatosEdicion = {
  certamen: { _id: string; nombre: string; tipo?: string };
  /** `enUltima`: se jugó en la edición más reciente. */
  categorias: (DatosAlta & { enUltima: boolean })[];
  /** Ya existen, pero esta persona no las maneja. */
  ajenas: { modalidad: string; categoria: string }[];
};
export type ResultadoEdicion = { certamenId: string; categorias: (ResultadoAlta & { nombre: string })[] };

export type ResultadoAlta = { competenciaId: string; temporadaId: string; inscriptos: number; invitados: number; partidos: number };

export const getDatosAlta = (competenciaId: string) => authFetch<DatosAlta>(`/competencias/${competenciaId}/alta-guiada`);

export const crearAlta = (body: PedidoAlta) =>
  authFetch<ResultadoAlta>('/competencias/alta-guiada', { method: 'POST', body: body as unknown as Record<string, unknown> });

export const getDatosEdicion = (certamenId: string) => authFetch<DatosEdicion>(`/certamenes/${certamenId}/alta-guiada`);

export const crearEdicion = (body: PedidoEdicion) =>
  authFetch<ResultadoEdicion>('/certamenes/alta-guiada', { method: 'POST', body: body as unknown as Record<string, unknown> });

export type PedidoLod = { categorias: { modalidad: string; categoria: string }[] }
  & ({ certamenId: string } | { competenciaId: string } | { organizacion: string; nombre: string });
export type ResultadoLod = { certamenId: string; nombre: string; categorias: { _id: string; modalidad: string; categoria: string }[] };

/** Crea una LoD o le suma modalidades. */
export const altaLod = (body: PedidoLod) =>
  authFetch<ResultadoLod>('/certamenes/lod', { method: 'POST', body: body as unknown as Record<string, unknown> });

/** Todos los equipos de una vez (así la búsqueda es inmediata), marcando los afiliados directos. */
export const listEquiposParaAlta = async (organizacionId: string): Promise<EquipoOpcion[]> => {
  const [equipos, afiliaciones] = await Promise.all([
    authFetch<{ items: EquipoOpcion[] }>('/equipos?limit=1000'),
    authFetch<{ equipos?: { _id: string; via: string | null }[] }>(`/afiliaciones?organizacion=${organizacionId}`),
  ]);
  const directos = new Set((afiliaciones.equipos ?? []).filter((e) => e.via === null).map((e) => e._id));
  return (equipos.items ?? []).map((e) => (directos.has(e._id) ? { ...e, afiliado: true } : e));
};

export type { FormatoLiga };
