import { authFetch } from '../../../shared/utils/authFetch';
import { crearSolicitudEdicion } from '../../../shared/features/solicitudes';
import type { DatosSede } from '../../../shared/features/sedes/FormularioSede';
import type { ISolicitudCrearPayload } from '../../../shared/features/solicitudes/types/solicitudesEdicion';

/** Usos que el dueño de una sede le presta a un equipo u organización (backend: USOS_SEDE). */
export const USOS_SEDE = ['local', 'jornadas', 'eventos', 'actividades'] as const;
export type UsoSede = (typeof USOS_SEDE)[number];
export const ETIQUETA_USO: Record<UsoSede, string> = {
  local: 'Partidos de local',
  jornadas: 'Jornadas',
  eventos: 'Eventos',
  actividades: 'Actividades',
};

type Ref = { _id: string; nombre: string; logo?: string; escudo?: string };

export interface CompartidaCon {
  tipo: 'equipo' | 'organizacion';
  equipo?: Ref | string | null;
  organizacion?: Ref | string | null;
  usos: UsoSede[];
}

export interface Sede {
  id: string;
  _id?: string;
  nombre: string;
  direccion?: string;
  coordenadas?: {
    lat: number;
    lng: number;
  };
  canchas?: string[];
  organizacion?: Ref | string | null;
  equipo?: Ref | string | null;
  compartidaCon?: CompartidaCon[];
}

const conId = (item: any): Sede => ({ ...item, id: item._id || item.id });
export const idDe = (r?: Ref | string | null) => (typeof r === 'string' ? r : r?._id ?? '');
export const nombreDe = (r?: Ref | string | null) => (typeof r === 'object' && r ? r.nombre : '');

export class SedeService {
  private static readonly API_ENDPOINT = '/sedes';

  static async getByOrganizacion(organizacionId: string): Promise<Sede[]> {
    const data = await authFetch<any[]>(`${this.API_ENDPOINT}?organizacion=${organizacionId}`);
    return data.map(conId);
  }

  static async getAll(): Promise<Sede[]> {
    const data = await authFetch<any[]>(this.API_ENDPOINT);
    return data.map(conId);
  }

  static async getById(id: string): Promise<Sede> {
    return conId(await authFetch<any>(`${this.API_ENDPOINT}/${id}`));
  }

  static async crear(body: DatosSede & { organizacion?: string; equipo?: string }): Promise<Sede> {
    return conId(await authFetch<any>(this.API_ENDPOINT, { method: 'POST', body }));
  }

  static async actualizar(id: string, body: DatosSede): Promise<Sede> {
    return conId(await authFetch<any>(`${this.API_ENDPOINT}/${id}`, { method: 'PUT', body }));
  }

  /** Reemplaza la lista de equipos/organizaciones con los que se comparte la sede. */
  static async compartir(id: string, compartidaCon: { tipo: 'equipo' | 'organizacion'; equipo?: string; organizacion?: string; usos: UsoSede[] }[]): Promise<Sede> {
    return conId(await authFetch<any>(`${this.API_ENDPOINT}/${id}/compartir`, { method: 'PUT', body: { compartidaCon } }));
  }

  /** Pide ser dueño de la sede. La aprueban sus admins actuales (o Overtime si no tiene). */
  static async reclamar(sedeId: string, para: { organizacionId: string } | { equipoId: string }) {
    return crearSolicitudEdicion({
      // TODO: sacar el cast cuando se regeneren los tipos (`npm run tipos` en overtime/).
      tipo: 'sede-reclamar' as unknown as ISolicitudCrearPayload['tipo'],
      entidad: sedeId,
      datosPropuestos: 'equipoId' in para ? { reclamaPara: 'equipo', ...para } : { reclamaPara: 'organizacion', ...para },
    });
  }
}

/** Listas para elegir con quién compartir (endpoints públicos). */
export const listarEquipos = () => authFetch<Ref[]>('/equipos');
export const listarOrganizaciones = () => authFetch<Ref[]>('/organizaciones');
