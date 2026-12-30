import { authFetch } from '../../../shared/utils/authFetch';
import type { FormatoLiga, PedidoAlta } from '../altaGuiada/reglas';

/** `afiliado`: pertenece a la organización, así que entra directo aunque no haya jugado. */
export type EquipoOpcion = { _id: string; nombre: string; escudo?: string; verificado?: boolean; afiliado?: boolean };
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
  /** Los que entran directo: ya jugaron la liga o están afiliados a la organización. */
  equipos: EquipoOpcion[];
};

export type ResultadoAlta = { competenciaId: string; temporadaId: string; inscriptos: number; invitados: number; partidos: number };

export const getDatosAlta = (competenciaId: string) => authFetch<DatosAlta>(`/competencias/${competenciaId}/alta-guiada`);

export const crearAlta = (body: PedidoAlta) =>
  authFetch<ResultadoAlta>('/competencias/alta-guiada', { method: 'POST', body: body as unknown as Record<string, unknown> });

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
