import { authFetch } from '../../shared/utils/authFetch';

export type EquipoGestionado = {
  _id: string;
  nombre: string;
  escudo: string;
  descripcion: string;
  jugadores: number;
  /** Nadie propio lo administra: se le puede buscar a alguien. */
  sinAdmin: boolean;
};

export type Contrato = {
  _id: string;
  jugador: { _id: string; nombre?: string; alias?: string } | null;
  rol?: string;
  desde?: string;
  hasta?: string | null;
  vigencia: 'vigente' | 'vencido' | 'futuro' | 'pendiente' | 'baja';
};
export type JugadorOpcion = { _id: string; nombre: string; alias?: string };
export type Genero = 'masculino' | 'femenino' | 'otro';
export type Periodo = { desde: string; hasta: string };

export const listarEquipos = (organizacionId: string) =>
  authFetch<EquipoGestionado[]>(`/gestion-equipos?organizacion=${organizacionId}`);

export const guardarDatos = (id: string, datos: { nombre: string; descripcion: string; escudo: string }) =>
  authFetch(`/equipos/${id}`, { method: 'PUT', body: datos });

/** Los que están hoy y los que empiezan más adelante. */
export const listarPlantel = async (equipoId: string) =>
  (await authFetch<Contrato[]>(`/jugador-equipo?equipo=${equipoId}`))
    .filter((c) => c.jugador && (c.vigencia === 'vigente' || c.vigencia === 'futuro'))
    .sort((a, b) => (a.jugador?.nombre ?? '').localeCompare(b.jugador?.nombre ?? '', 'es'));

export const buscarJugadores = (equipoId: string, q: string) =>
  authFetch<JugadorOpcion[]>(`/jugador-equipo/opciones?equipo=${equipoId}&q=${encodeURIComponent(q)}`);

/** Ficha sin cuenta: la persona la reclama después. */
export const crearJugador = (nombre: string, genero: Genero) =>
  authFetch<JugadorOpcion>('/jugadores', { method: 'POST', body: { nombre, genero, ghostPlayer: true } });

/** Entra en el momento si la ficha no tiene dueño. Si tiene, le llega un pedido y decide esa persona. */
export async function fichar(equipoId: string, jugadorId: string, { desde, hasta }: Periodo): Promise<'listo' | 'pedido'> {
  try {
    await authFetch('/jugador-equipo', { method: 'POST', body: { equipoId, jugadorId, rol: 'jugador', desde, hasta: hasta || undefined } });
    return 'listo';
  } catch (e) {
    if ((e as { status?: number }).status !== 403) throw e;
  }
  await authFetch('/solicitudes-edicion', {
    method: 'POST',
    body: {
      tipo: 'jugador-equipo-crear',
      entidad: null,
      datosPropuestos: { equipoId, jugadorId, rol: 'jugador', fechaInicio: desde, fechaFin: hasta || undefined, estado: 'aceptado' },
    },
  });
  return 'pedido';
}

export const terminarContrato = (id: string) =>
  authFetch(`/jugador-equipo/${id}`, { method: 'PUT', body: { estado: 'baja', hasta: new Date().toISOString() } });
