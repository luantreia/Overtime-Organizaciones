import { authFetch } from '../../../shared/utils/authFetch';
import { fechaDePartido } from '../../../shared/utils/fechaPartido';

export type RolPlanillero =
  | 'planillero' | 'arbitro' | 'arbitro_segundo' | 'arbitro_linea' | 'cronometrista' | 'mesa' | 'transmision' | 'veedor';

export type BackendAsignacionPartido = {
  _id: string;
  usuarioId: string | { _id: string; nombre?: string; email?: string };
  partido?: string;
  fase?: string;
  /** El equipo designado que puso a esta persona. Sin equipo, la eligió la organización. */
  equipo?: string | null;
  rol: RolPlanillero;
  permisos: string[];
  estado: 'activa' | 'revocada';
  desde?: string;
  hasta?: string;
  notas?: string;
};

export type CrearAsignacionPayload = {
  email?: string;
  usuarioId?: string;
  partido?: string;
  fase?: string;
  rol: RolPlanillero;
  desde?: string;
  hasta?: string;
  notas?: string;
};

export const ROLES_PLANILLERO: Array<{ value: RolPlanillero; label: string; ayuda: string }> = [
  { value: 'planillero', label: 'Planillero', ayuda: 'Carga jugadores, sets y resultado' },
  { value: 'arbitro', label: 'Árbitro principal', ayuda: 'Carga sets y resultado' },
  { value: 'arbitro_segundo', label: 'Segundo árbitro', ayuda: 'Carga sets y resultado' },
  { value: 'arbitro_linea', label: 'Juez de línea', ayuda: 'Ve el partido, no carga nada' },
  { value: 'cronometrista', label: 'Cronometrista', ayuda: 'Maneja el reloj y los sets' },
  { value: 'mesa', label: 'Mesa', ayuda: 'Carga sets y estadísticas' },
  { value: 'transmision', label: 'Transmisión', ayuda: 'Maneja cámaras, gráficos y videos' },
  { value: 'veedor', label: 'Veedor', ayuda: 'Solo observa, no carga nada' },
];

export const nombreDeRolPartido = (rol: RolPlanillero): string => ROLES_PLANILLERO.find((r) => r.value === rol)?.label ?? rol;

/**
 * Puestos del cuerpo arbitral, en el orden en que se cargan. `lugares` son los que se ofrecen y
 * `maximo` los que entran, sumando a los equipos designados (CUERPO_ARBITRAL en el servidor).
 */
export const PUESTOS_CUERPO: { rol: RolPlanillero; lugares: number; maximo: number }[] = [
  { rol: 'arbitro', lugares: 1, maximo: 1 },
  { rol: 'arbitro_segundo', lugares: 1, maximo: 1 },
  { rol: 'arbitro_linea', lugares: 4, maximo: 4 },
  { rol: 'cronometrista', lugares: 1, maximo: 1 },
  { rol: 'planillero', lugares: 1, maximo: 3 },
  { rol: 'mesa', lugares: 1, maximo: 2 },
];

export type EquipoDesignado = { equipo: string; puestos: { rol: RolPlanillero; cantidad: number }[] };

/**
 * Deja el cuerpo arbitral de esos partidos tal cual. `avisos`: personas o equipos con dos partidos a
 * la misma hora. Sin `equipos`, los designados quedan como estaban.
 */
export async function guardarCuerpoArbitral(partidos: string[], puestos: { rol: RolPlanillero; usuarioId: string }[], equipos?: EquipoDesignado[]) {
  return authFetch<{ ok: true; avisos: string[] }>('/asignaciones-partido/cuerpo', { method: 'PUT', body: { partidos, puestos, ...(equipos ? { equipos } : {}) } });
}

export async function listAsignacionesPorPartido(partidoId: string) {
  return authFetch<BackendAsignacionPartido[]>(`/asignaciones-partido?partido=${partidoId}`);
}

export async function listAsignacionesPorFase(faseId: string) {
  return authFetch<BackendAsignacionPartido[]>(`/asignaciones-partido?fase=${faseId}`);
}

export async function crearAsignacion(payload: CrearAsignacionPayload) {
  return authFetch<BackendAsignacionPartido>('/asignaciones-partido', {
    method: 'POST',
    body: { ...payload },
  });
}

export async function revocarAsignacion(id: string) {
  return authFetch<{ mensaje: string }>(`/asignaciones-partido/${id}`, { method: 'DELETE' });
}

/** Fin del día de la fecha dada, en hora local — el default para una asignación de un partido. */
export function finDelDia(fecha?: string): string | undefined {
  const d = fechaDePartido(fecha);
  if (!d) return undefined;
  d.setHours(23, 59, 59, 999);
  return d.toISOString();
}

export function nombreDeUsuario(a: BackendAsignacionPartido): string {
  const u = a.usuarioId;
  if (!u) return 'Usuario';
  if (typeof u === 'string') return u;
  return u.nombre || u.email || u._id;
}

export function emailDeUsuario(a: BackendAsignacionPartido): string | undefined {
  const u = a.usuarioId;
  return typeof u === 'string' ? undefined : u.email;
}
