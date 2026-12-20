import { authFetch } from '../../../shared/utils/authFetch';
import type { Jugador, SolicitudJugador, ContratoJugadorResumen, EstadoJugador } from '../../../types';

type GetJugadoresQuery = {
  equipoId: string;
  estado?: EstadoJugador | string;
};

export const getJugadoresEquipo = async (query: GetJugadoresQuery): Promise<Jugador[]> => {
  const params = new URLSearchParams();
  if (query.equipoId) params.set('equipo', query.equipoId);
  if (query.estado) params.set('estado', query.estado);

  // Contratos JugadorEquipo del equipo (no /jugadores — esa ruta no filtra por equipo).
  const backend = await authFetch<any[]>(`/jugador-equipo?${params.toString()}`);
  return backend.map((b) => {
    const j = b.jugador || {};
    return {
      id: j._id ?? j.id ?? '',
      nombre: j.nombre ?? j.alias ?? 'Jugador',
      posicion: '—',
      estado: (b.estado as EstadoJugador) ?? 'activo',
      numeroCamiseta: undefined,
      rolEnEquipo: b.rol ?? undefined,
      fechaInicio: b.desde ?? undefined,
      fechaFin: b.hasta ?? undefined,
      contratoId: b._id ?? b.id ?? undefined,
    };
  });
};

const jugadorEquipoService = {
  getJugadoresEquipo,
};

export default jugadorEquipoService;
