import { authFetch } from '../../../shared/utils/authFetch';
import type { BackendFase } from './fasesService';

export type BackendCompetencia = {
  _id: string;
  nombre?: string;
  organizacion?: { _id: string; nombre?: string } | string;
  /** De qué competencia es categoría. null = va sola. */
  certamen?: { _id: string; nombre: string } | null;
  modalidad?: string;
  categoria?: string;
  tipo?: 'liga' | 'torneo' | 'otro' | string;
  estado?: string;
  fechaInicio?: string;
  fechaFin?: string;
  descripcion?: string;
  rankedEnabled?: boolean;
  /** Minutos de cada tiempo del partido. null = 20 (o lo que diga cada fase). */
  duracionTiempoMinutos?: number | null;
};

export type AdminUser = { _id: string; email?: string; nombre?: string };

export type BackendCompetenciaDetalle = BackendCompetencia & {
  esAdmin?: boolean;
  administradores?: AdminUser[];
};

export async function listCompetencias(): Promise<BackendCompetencia[]> {
  return authFetch<BackendCompetencia[]>('/competencias');
}

export async function listCompetenciasByOrganizacion(organizacionId: string): Promise<BackendCompetencia[]> {
  const all = await listCompetencias();
  return all.filter((c) => {
    const org = c.organizacion;
    if (!org) return false;
    if (typeof org === 'string') return org === organizacionId;
    return org._id === organizacionId;
  });
}

/** Dice de qué competencia es esta categoría: una que ya existe, una nueva o ninguna. */
export const asignarCertamen = (competenciaId: string, destino: { certamen: string | null } | { nombre: string }) =>
  authFetch<{ certamen: string | null }>(`/certamenes/de/${competenciaId}`, { method: 'PUT', body: destino });

export type CrearCompetenciaPayload = {
  organizacion: string;
  modalidad: 'Foam' | 'Cloth';
  categoria: 'Masculino' | 'Femenino' | 'Mixto' | 'Libre';
  tipo?: 'liga' | 'torneo' | 'otro';
  fechaInicio: string;
  fechaFin?: string;
  descripcion?: string;
  rankedEnabled?: boolean;
  /** Minutos de cada tiempo del partido. null = 20 (o lo que diga cada fase). */
  duracionTiempoMinutos?: number | null;
};

export async function crearCompetencia(payload: CrearCompetenciaPayload): Promise<BackendCompetencia> {
  return authFetch<BackendCompetencia>('/competencias', { method: 'POST', body: payload });
}

export async function actualizarCompetencia(id: string, body: Partial<CrearCompetenciaPayload & { nombre?: string; estado?: string }>): Promise<BackendCompetencia> {
  return authFetch<BackendCompetencia>(`/competencias/${id}`, { method: 'PUT', body });
}

export async function eliminarCompetencia(id: string): Promise<{ mensaje?: string } | undefined> {
  return authFetch<{ mensaje: string }>(`/competencias/${id}`, { method: 'DELETE' });
}

export async function getCompetenciaAdministradores(id: string): Promise<{ administradores: AdminUser[] }> {
  return authFetch<{ administradores: AdminUser[] }>(`/competencias/${id}/administradores`);
}

export async function addCompetenciaAdministrador(id: string, payload: { adminUid?: string; email?: string }) {
  return authFetch<{ administradores: AdminUser[] }>(`/competencias/${id}/administradores`, { method: 'POST', body: payload });
}

export async function removeCompetenciaAdministrador(id: string, adminUid: string) {
  return authFetch<{ administradores: AdminUser[] }>(`/competencias/${id}/administradores/${adminUid}`, { method: 'DELETE' });
}

export async function getCompetenciaById(id: string): Promise<BackendCompetenciaDetalle> {
  return authFetch<BackendCompetenciaDetalle>(`/competencias/${id}`);
}

export type BackendFaseConParticipaciones = {
  _id: string;
  temporada: string;
  nombre?: string;
  tipo?: string;
  estado?: string;
  orden?: number;
  fechaInicio?: string;
  fechaFin?: string;
  configuracion?: BackendFase['configuracion'];
  participaciones: Array<{
    _id: string;
    fase: string;
    participacionTemporada: string | { _id: string; equipo?: string | { _id: string; nombre?: string } };
    grupo?: string;
    division?: string;
    puntos?: number;
    posicion?: number;
    clasificado?: boolean;
    eliminado?: boolean;
    seed?: number;
  }>;
};

export type BackendTemporadaConDatos = {
  _id: string;
  competencia: string;
  nombre: string;
  descripcion?: string;
  estado?: string;
  ganador?: string | { _id: string; nombre?: string } | null;
  fechaInicio?: string;
  fechaFin?: string;
  participaciones: Array<{
    _id: string;
    temporada: string;
    equipo: string | { _id: string; nombre?: string };
    estado?: string;
  }>;
  fases: BackendFaseConParticipaciones[];
};

export type BackendCompetenciaDetalleCompleto = BackendCompetenciaDetalle & {
  /** 'partidos', 'ranking' o 'equipos inscriptos': con algo cargado, modalidad, categoría y ranking no se cambian. */
  tiene?: string | null;
  temporadas: BackendTemporadaConDatos[];
};

export async function getCompetenciaDetalle(id: string): Promise<BackendCompetenciaDetalleCompleto> {
  return authFetch<BackendCompetenciaDetalleCompleto>(`/competencias/${id}/detalle`);
}
