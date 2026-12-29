import { authFetch } from '../../../shared/utils/authFetch';
import type { FormatoLiga, PedidoAlta } from '../altaGuiada/reglas';

export type EquipoOpcion = { _id: string; nombre: string; escudo?: string; verificado?: boolean };
export type TipoFase = 'grupo' | 'liga' | 'playoff' | 'promocion' | 'otro';

export type TemporadaAnterior = {
  _id: string;
  nombre: string;
  fases: { nombre: string; tipo: TipoFase }[];
  preguntaClasificados: boolean;
  clasifican: number;
  equipos: { equipo: string; zona: string | null; cambio: 'asciende' | 'desciende' | null }[];
};

export type DatosAlta = {
  competencia: { _id: string; nombre?: string; modalidad?: string; categoria?: string };
  /** Nombres ya usados, para no repetirlos. */
  temporadas: string[];
  anterior: TemporadaAnterior | null;
  /** Los que ya jugaron la liga: entran directo. */
  equipos: EquipoOpcion[];
};

export type ResultadoAlta = { competenciaId: string; temporadaId: string; inscriptos: number; invitados: number; partidos: number };

export const getDatosAlta = (competenciaId: string) => authFetch<DatosAlta>(`/competencias/${competenciaId}/alta-guiada`);

export const crearAlta = (body: PedidoAlta) =>
  authFetch<ResultadoAlta>('/competencias/alta-guiada', { method: 'POST', body: body as unknown as Record<string, unknown> });

/** Todos los equipos de una vez: así la búsqueda es inmediata. */
export const listEquiposParaAlta = async (): Promise<EquipoOpcion[]> =>
  (await authFetch<{ items: EquipoOpcion[] }>('/equipos?limit=1000')).items ?? [];

export type { FormatoLiga };
