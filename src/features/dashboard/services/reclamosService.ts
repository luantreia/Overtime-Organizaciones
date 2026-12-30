import { authFetch } from '../../../shared/utils/authFetch';

export type Lado = 'local' | 'visitante';
export type Reclamo = {
  partido: string;
  fecha: string;
  competencia: { _id: string; nombre?: string } | null;
  local: { nombre?: string; marcador: number };
  visitante: { nombre?: string; marcador: number };
  respuestas: { lado: Lado; estado: 'pendiente' | 'confirmado' | 'reclamado'; motivo: string }[];
};

export const listarReclamos = (organizacionId: string) =>
  authFetch<Reclamo[]>(`/confirmaciones-resultado/reclamos?organizacion=${organizacionId}`);

export const resolverReclamo = (
  partidoId: string,
  body: { accion: 'mantenido' } | { accion: 'corregido'; marcadorLocal: number; marcadorVisitante: number },
) => authFetch<{ ok: true; avisoLlave?: string }>(`/confirmaciones-resultado/${partidoId}/resolucion`, { method: 'POST', body });
