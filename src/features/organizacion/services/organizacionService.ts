import { authFetch } from '../../../shared/utils/authFetch';
import type { Organizacion, RedesSociales } from '../../../types';
import { resolverPermisos, type PermisosBackend } from '../permisos';

type BackendOrganizacion = {
  _id: string;
  nombre: string;
  descripcion?: string;
  logo?: string;
  sitioWeb?: string;
  videoFondoUrl?: string;
  redesSociales?: RedesSociales;
  activa?: boolean;
  esAdmin?: boolean;
  nueva?: boolean;
  oculta?: boolean;
};

const mapOrganizacion = (o: BackendOrganizacion, permisos: PermisosBackend | null = null): Organizacion => ({
  id: o._id,
  nombre: o.nombre,
  descripcion: o.descripcion,
  logoUrl: o.logo,
  sitioWeb: o.sitioWeb,
  videoFondoUrl: o.videoFondoUrl,
  redesSociales: o.redesSociales,
  nueva: o.nueva,
  oculta: o.oculta,
  permisos: resolverPermisos(permisos),
});

export async function getOrganizacionesDelUsuario(): Promise<Organizacion[]> {
  const data = await authFetch<BackendOrganizacion[]>('/organizaciones/admin');
  // Quien administra puede todo; del resto hay que preguntar qué le toca.
  return Promise.all(
    data.map(async (o) =>
      mapOrganizacion(o, o.esAdmin === false ? await authFetch<PermisosBackend>(`/organizaciones/${o._id}/mis-permisos`) : null),
    ),
  );
}

/** Queda lista en el momento: no espera aprobación. */
export const crearOrganizacion = (datos: { nombre: string; descripcion?: string }) =>
  authFetch<{ _id: string }>('/organizaciones', { method: 'POST', body: datos });

export const nombresDeOrganizaciones = () => authFetch<{ _id: string; nombre: string }[]>('/organizaciones');

export const reenviarVerificacion = () => authFetch<{ message: string }>('/auth/verificar-email/reenviar', { method: 'POST' });

export async function updateOrganizacion(id: string, payload: Partial<Organizacion>): Promise<Organizacion> {
  const backendPayload = {
    nombre: payload.nombre,
    descripcion: payload.descripcion,
    logo: payload.logoUrl,
    sitioWeb: payload.sitioWeb,
    videoFondoUrl: payload.videoFondoUrl,
    redesSociales: payload.redesSociales,
  };
  const data = await authFetch<BackendOrganizacion>(`/organizaciones/${id}`, {
    method: 'PUT',
    body: backendPayload,
  });
  return mapOrganizacion(data);
}
