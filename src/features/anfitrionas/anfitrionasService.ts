import { authFetch } from '../../shared/utils/authFetch';

/** La anfitriona recibe una edición de otra organización y opera sus partidos. */
export type Org = { _id: string; nombre: string; logo?: string | null };
export type EdicionAnfitriona = {
  nombre: string;
  fechaInicio: string | null;
  /** Mientras está abierta se puede operar; después queda como historial. */
  abierta: boolean;
  temporadas: { _id: string; competencia: string; modalidad?: string; categoria?: string; abierta: boolean }[];
};
export type EdicionRecibida = EdicionAnfitriona & { _id: string; duenia: Org };
export type Nombradas = {
  edicion: EdicionAnfitriona | null;
  nombradas: { _id: string; estado: 'pendiente' | 'activa'; organizacion: Org }[];
  opciones: Org[];
};

export const getNombradas = (temporadaId: string) => authFetch<Nombradas>(`/anfitrionas/nombradas?temporada=${temporadaId}`);
export const getRecibidas = (organizacionId: string) =>
  authFetch<{ pedidos: EdicionRecibida[]; ediciones: EdicionRecibida[] }>(`/anfitrionas/recibidas?organizacion=${organizacionId}`);
export const nombrarAnfitriona = (temporada: string, organizacion: string) =>
  authFetch<{ estado: string }>('/anfitrionas', { method: 'POST', body: { temporada, organizacion } });
export const responderAnfitriona = (id: string, acepta: boolean) =>
  authFetch(`/anfitrionas/${id}/respuesta`, { method: 'POST', body: { acepta } });
export const terminarAnfitriona = (id: string) => authFetch(`/anfitrionas/${id}/fin`, { method: 'POST' });
