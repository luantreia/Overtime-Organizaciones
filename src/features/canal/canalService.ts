import { authFetch } from '../../shared/utils/authFetch';

export type EstadoCanal = 'visible' | 'faltanVideos' | 'apagado' | 'oculto';

export interface FuenteYoutube {
  channelId: string;
  nombre: string;
  vivos: boolean;
}

export interface VideoCanal {
  _id: string;
  youtubeId: string;
  titulo: string;
  enTv: boolean;
  /** Ya se puede programar (se conoce su duración). */
  listo: boolean;
  /** Por qué está en el canal. Sólo los cargados y elegidos se sacan de a uno. */
  origen: 'cargado' | 'elegido' | 'competencia' | 'equipo';
  partido: { _id: string; fecha?: string; equipoLocal?: { nombre: string } | null; equipoVisitante?: { nombre: string } | null } | null;
  competencia: { _id: string; nombre: string } | null;
}

/** GET /tv/organizaciones/:id. Todos los cambios devuelven lo mismo, ya actualizado. */
export interface CanalOrganizacion {
  canal: { _id: string; slug: string; nombre: string; descripcion?: string; activo: boolean; destacados: string[]; fuentesYoutube: FuenteYoutube[] };
  estado: EstadoCanal;
  minimo: number;
  cantidad: number;
  competencias: { _id: string; nombre: string; incluida: boolean; videos: number }[];
  equipos: { _id: string; nombre: string; escudo: string | null; seleccion: boolean; incluido: boolean; videos: number }[];
  videos: VideoCanal[];
  total: number;
}

export interface VideoDeYoutube {
  youtubeId: string;
  titulo: string;
  publicado: string | null;
  enCanal: boolean;
}

export type CambiosCanal = {
  nombre?: string;
  descripcion?: string;
  activo?: boolean;
  destacados?: string[];
  equiposExcluidos?: string[];
  competenciasExcluidas?: string[];
};
type Sumados = { sumados: number; repetidos: number };

const base = (org: string) => `/tv/organizaciones/${org}`;

export const getCanal = (org: string) => authFetch<CanalOrganizacion>(base(org));
export const guardarCanal = (org: string, body: CambiosCanal) => authFetch<CanalOrganizacion>(base(org), { method: 'PUT', body });
export const agregarFuente = (org: string, url: string) => authFetch<CanalOrganizacion>(`${base(org)}/fuentes`, { method: 'POST', body: { url } });
export const cambiarVivos = (org: string, channelId: string, vivos: boolean) =>
  authFetch<CanalOrganizacion>(`${base(org)}/fuentes/${channelId}`, { method: 'PATCH', body: { vivos } });
export const quitarFuente = (org: string, channelId: string) => authFetch<CanalOrganizacion>(`${base(org)}/fuentes/${channelId}`, { method: 'DELETE' });
export const getVideosDeFuente = (org: string, channelId: string, pagina?: string | null) =>
  authFetch<{ items: VideoDeYoutube[]; siguiente: string | null; completo: boolean }>(
    `${base(org)}/fuentes/${channelId}/videos${pagina ? `?pageToken=${encodeURIComponent(pagina)}` : ''}`,
  );
export const sumarDeFuente = (org: string, channelId: string, videos: { youtubeId: string; titulo: string }[]) =>
  authFetch<Sumados>(`${base(org)}/fuentes/${channelId}/videos`, { method: 'POST', body: { videos } });
export const sumarPorLink = (org: string, body: { url: string; titulo?: string }) => authFetch<Sumados>(`${base(org)}/videos`, { method: 'POST', body });
export const sacarVideo = (org: string, videoId: string) => authFetch<CanalOrganizacion>(`${base(org)}/videos/${videoId}`, { method: 'DELETE' });

export const nombreVideo = (v: VideoCanal) =>
  v.titulo || (v.partido ? `${v.partido.equipoLocal?.nombre ?? 'Local'} vs ${v.partido.equipoVisitante?.nombre ?? 'Visitante'}` : 'Video sin título');
