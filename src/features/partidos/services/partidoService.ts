import type { SetPartidoEstadoSet } from '../../../shared/types/modelos.generado';
import type { PartidoCategoria, PartidoEtapa, PartidoModalidad, PartidoModoEstadisticas, PartidoModoVisualizacion } from '../../../shared/types/modelos.generado';
import type { PartidoEstado } from '../../../shared/types/modelos.generado';
import { lugarParaGuardar, textoLugar, type Lugar } from '../../../shared/features/sedes/SelectorSede';
import { authFetch } from '../../../shared/utils/authFetch';
import { diaPartido, fechaParaGuardar, horaPartido } from '../../../shared/utils/fechaPartido';
import type { Partido, JugadorPartido, Competencia } from '../../../types';

type PartidoQuery = {
  equipoId: string;
  estado?: PartidoEstado;
  competenciaId?: string;
};

export const crearPartidoCompetencia = async (payload: {
  equipoLocalId: string;
  equipoVisitanteId: string;
  fecha: string;
  hora?: string;
  ubicacion?: string;
  competenciaId?: string;
  faseId?: string;
  modalidad?: string;
  categoria?: string;
  etapa?: string;
  /** Posición dentro de la ronda (0, 1, 2...) para que el cuadro se ordene por estructura real
   * del bracket y no por fecha de carga. Sin esto, cada ronda creada a mano cae en el fallback
   * de fecha/hora de `derivarRondas.ordenarDentroDeRonda`. */
  posicionBracket?: number;
}): Promise<Partido> => {
  const partido = await authFetch<BackendPartido>('/partidos', {
    method: 'POST',
    body: {
      equipoLocal: payload.equipoLocalId,
      equipoVisitante: payload.equipoVisitanteId,
      fecha: fechaParaGuardar(payload.fecha, payload.hora),
      ubicacion: payload.ubicacion,
      competencia: payload.competenciaId,
      fase: payload.faseId,
      modalidad: payload.modalidad,
      categoria: payload.categoria,
      etapa: payload.etapa,
      posicionBracket: payload.posicionBracket,
      estado: 'programado',
    },
  });
  return mapPartido(partido);
};

type PartidoUpdatePayload = {
  /** Con sede, el servidor copia su nombre en `ubicacion`. */
  sede?: string | null;
  cancha?: string | null;
  estado?: Partido['estado'] | BackendPartido['estado'];
  escenario?: Partido['escenario'];
  ubicacion?: string;
  fecha?: string;
  fechaConfirmada?: boolean;
  hora?: string;
  nombrePartido?: string;
  marcadorLocal?: number;
  marcadorVisitante?: number;
  marcadorModificadoManualmente?: boolean;
  modalidad?: string;
  categoria?: string;
  competencia?: string | BackendCompetencia;
  etapa?: string;
  /** «Fecha 2» de su competencia. */
  jornada?: string | null;
  posicionBracket?: number;
  videoUrl?: string;
};

type PartidoCreatePayload = {
  equipoId: string;
  rival: string;
  fecha: string;
  hora?: string;
  lugar?: Lugar;
  rivalId: string;
  modalidad: PartidoModalidad;
  categoria: PartidoCategoria;
};

type AlineacionPayload = {
  jugadores: Array<{
    jugadorId: string;
    rol: 'jugador' | 'entrenador';
  }>;
};

type AsistenciaPayload = {
  confirmoAsistencia: boolean;
  notas?: string;
};

export type JugadorSimple = {
  _id?: string;
  nombre?: string;
  apellido?: string;
  alias?: string;
  name?: string;
  fullName?: string;
};

export type EquipoReferencia = string | { _id: string };

export interface JugadorPartidoResumen {
  _id: string;
  jugador: JugadorSimple | string;
  equipo: EquipoReferencia;
}

export type JugadorPartidoCreatePayload = {
  partido: string;
  jugador: string;
  equipo: string;
  jugadorTemporada?: string;
  rol?: 'jugador' | 'entrenador';
  creadoPor?: string;
};

export type PartidoDetallado = BackendPartido & {
  marcadorModificadoManualmente?: boolean;
  modalidad?: string;
  categoria?: string;
  sets?: SetPartido[];
  modoVisualizacion?: PartidoModoVisualizacion;
  modoEstadisticas?: PartidoModoEstadisticas;
};

export type SetPartido = {
  _id: string;
  partido: string;
  numeroSet: number;
  estadoSet: SetPartidoEstadoSet;
  ganadorSet: 'local' | 'visitante' | 'pendiente' | string;
  estadisticas?: unknown;
  creadoPor?: string;
  marcadorLocal?: number;
  marcadorVisitante?: number;
};

export type CrearSetPayload = {
  partido: string;
  numeroSet: number;
  estadoSet?: SetPartido['estadoSet'];
  ganadorSet?: SetPartido['ganadorSet'];
};

export type ActualizarSetPayload = Partial<Omit<SetPartido, '_id' | 'partido' | 'numeroSet'>>;

type BackendCompetencia = {
  _id: string;
  nombre?: string;
};

type BackendEquipoRef = {
  _id: string;
  nombre?: string;
  escudo?: string;
  logoUrl?: string;
};

export type EquipoRef = BackendEquipoRef | string | null | undefined;

export const extractEquipoId = (equipo?: EquipoRef): string | undefined => {
  if (!equipo) return undefined;
  return typeof equipo === 'string' ? equipo : equipo._id;
};

export const extractEquipoNombre = (equipo?: EquipoRef, fallback: string = 'Equipo'): string => {
  if (!equipo) return fallback;
  if (typeof equipo === 'string') {
    return equipo || fallback;
  }
  return equipo.nombre ?? fallback;
};

type BackendPartido = {
  _id: string;
  nombrePartido?: string;
  fecha: string;
  fechaConfirmada?: boolean;
  ubicacion?: string;
  sede?: { _id: string; nombre?: string } | string | null;
  cancha?: string | null;
  competencia?: BackendCompetencia | string;
  fase?: { _id: string } | string;
  equipoLocal?: BackendEquipoRef | string;
  equipoVisitante?: BackendEquipoRef | string;
  marcadorLocal?: number;
  marcadorVisitante?: number;
  estado?: PartidoEstado;
  etapa?: PartidoEtapa | null;
  jornada?: string | null;
};

const mapCompetencia = (data?: BackendPartido['competencia']): Competencia | undefined => {
  if (!data) return undefined;
  if (typeof data === 'string') {
    return {
      id: data,
      nombre: 'Competencia',
    };
  }
  return {
    id: data._id,
    nombre: data.nombre ?? 'Competencia',
  };
};

const mapEquipoNombre = (equipo?: BackendEquipoRef | string): { id: string; nombre: string; escudo?: string } | undefined => {
  if (!equipo) return undefined;
  if (typeof equipo === 'string') {
    return { id: equipo, nombre: 'Equipo' };
  }
  return { 
    id: equipo._id, 
    nombre: equipo.nombre ?? 'Equipo',
    escudo: equipo.escudo ?? equipo.logoUrl 
  };
};

export const mapEstadoPartido = (estado?: BackendPartido['estado']): Partido['estado'] => {
  switch (estado) {
    case 'programado':
      return 'programado';
    case 'en_juego':
      return 'en_juego';
    case 'finalizado':
      return 'finalizado';
    case 'suspendido':
      return 'suspendido';
    case 'cancelado':
      return 'cancelado';
    default:
      return 'programado';
  }
};

export const mapEstadoPartidoToBackend = (
  estado?: Partido['estado'] | BackendPartido['estado'],
): BackendPartido['estado'] => {
  switch (estado) {
    case 'programado':
    case undefined:
      return 'programado';
    case 'en_juego':
      return 'en_juego';
    case 'finalizado':
      return 'finalizado';
    case 'suspendido':
      return 'suspendido';
    case 'cancelado':
      return 'cancelado';
    default:
      return 'programado';
  }
};

const mapPartido = (partido: BackendPartido, contextoEquipoId?: string): Partido => {
  const competencia = mapCompetencia(partido.competencia);
  const local = mapEquipoNombre(partido.equipoLocal);
  const visitante = mapEquipoNombre(partido.equipoVisitante);

  const esLocal = contextoEquipoId && local && local.id === contextoEquipoId;
  const esVisitante = contextoEquipoId && visitante && visitante.id === contextoEquipoId;

  const estado = mapEstadoPartido(partido.estado);

  const fecha = diaPartido(partido.fecha);
  const hora = horaPartido(partido.fecha);

  let rivalNombre = visitante?.nombre ?? local?.nombre ?? partido.nombrePartido ?? 'Rival';
  if (esLocal && visitante?.nombre) {
    rivalNombre = visitante.nombre;
  } else if (esVisitante && local?.nombre) {
    rivalNombre = local.nombre;
  }

  if (!rivalNombre) {
    rivalNombre = 'Rival';
  }

  const puntosEquipo = esLocal
    ? partido.marcadorLocal ?? 0
    : esVisitante
    ? partido.marcadorVisitante ?? 0
    : partido.marcadorLocal ?? 0;
  const puntosRival = esLocal
    ? partido.marcadorVisitante ?? 0
    : esVisitante
    ? partido.marcadorLocal ?? 0
    : partido.marcadorVisitante ?? 0;

  const mapped: Partido = {
    id: partido._id,
    fecha,
    hora,
    fechaAConfirmar: partido.fechaConfirmada === false,
    rival: rivalNombre,
    estado,
    escenario: textoLugar(partido),
    competencia,
    faseId: typeof partido.fase === 'string' ? partido.fase : partido.fase?._id,
    etapa: partido.etapa,
    fechaLiga: partido.jornada && /fecha \d|\d.{0,3} fecha/i.test(partido.jornada) ? partido.jornada : undefined,
    localNombre: local?.nombre,
    visitanteNombre: visitante?.nombre,
    grupo: (partido as any).grupo ?? null,
    division: (partido as any).division ?? null,
    posicionBracket: (partido as any).posicionBracket ?? 0,
    llave: (partido as any).llave,
    ronda: (partido as any).ronda,
    condicional: (partido as any).condicional,
    avanzaGanadorA: (partido as any).avanzaGanadorA,
    avisoLlave: (partido as any).avisoLlave,
    equipoLocal: local ? { id: local.id, nombre: local.nombre, escudo: local.escudo } : undefined,
    equipoVisitante: visitante ? { id: visitante.id, nombre: visitante.nombre, escudo: visitante.escudo } : undefined,
    marcadorLocal: partido.marcadorLocal,
    marcadorVisitante: partido.marcadorVisitante,
    isRanked: (partido as any).isRanked,
    rojoPlayers: (partido as any).rojoPlayers || (partido as any).matchTeams?.find((t: any) => t.color === 'rojo')?.players,
    azulPlayers: (partido as any).azulPlayers || (partido as any).matchTeams?.find((t: any) => t.color === 'azul')?.players,
    ratingDeltas: (partido as any).ratingDeltas,
    sets: (partido as any).sets,
    modalidad: (partido as any).modalidad,
    categoria: (partido as any).categoria,
    videoUrl: (partido as any).videoUrl,
  };

  // Sin jugar, el servidor manda 0 a 0: eso no es un resultado.
  const tieneMarcador = !!partido.marcadorLocal || !!partido.marcadorVisitante;
  if (estado === 'finalizado' || estado === 'en_juego' || tieneMarcador) {
    mapped.resultado = {
      puntosEquipo,
      puntosRival,
    };
  }

  return mapped;
};

type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

const handlePartidosResponse = (response: BackendPartido[] | PaginatedResponse<BackendPartido>): BackendPartido[] => {
  if (Array.isArray(response)) {
    return response;
  }
  return response.items || [];
};

export const getPartidos = async ({ equipoId, estado, competenciaId }: PartidoQuery): Promise<Partido[]> => {
  const params = new URLSearchParams();
  if (equipoId) params.set('equipo', equipoId);
  if (estado) params.set('estado', estado);
  if (competenciaId) params.set('competencia', competenciaId);

  const response = await authFetch<BackendPartido[] | PaginatedResponse<BackendPartido>>(`/partidos?${params.toString()}`);
  const partidos = handlePartidosResponse(response);
  return partidos.map((partido) => mapPartido(partido, equipoId));
};

export const getPartido = async (partidoId: string, equipoId?: string): Promise<Partido> => {
  const partido = await authFetch<BackendPartido>(`/partidos/${partidoId}`);
  return mapPartido(partido, equipoId);
};

export const getPartidosPorCompetencia = async (competenciaId: string): Promise<Partido[]> => {
  const params = new URLSearchParams();
  if (competenciaId) params.set('competencia', competenciaId);
  params.set('limit', '1000');
  params.set('_ts', Date.now().toString());
  const response = await authFetch<BackendPartido[] | PaginatedResponse<BackendPartido>>(`/partidos?${params.toString()}`);
  const partidos = handlePartidosResponse(response);
  return partidos.map((partido) => mapPartido(partido));
};

export const getPartidosPorTemporada = async (temporadaId: string): Promise<Partido[]> => {
  const params = new URLSearchParams();
  if (temporadaId) params.set('temporadaId', temporadaId);
  params.set('_ts', Date.now().toString());
  // El backend pagina por defecto (20). Solicitamos un límite mayor para traer todos los partidos de la temporada.
  if (!params.has('limit')) params.set('limit', '1000');
  const response = await authFetch<BackendPartido[] | PaginatedResponse<BackendPartido>>(`/partidos?${params.toString()}`);
  const partidos = handlePartidosResponse(response);
  return partidos.map((partido) => mapPartido(partido));
};

export const getPartidosPorFase = async (faseId: string): Promise<Partido[]> => {
  const params = new URLSearchParams();
  if (faseId) params.set('fase', faseId);
  // El backend pagina por defecto (20). Solicitamos un límite mayor para traer todos los partidos de la fase.
  if (!params.has('limit')) params.set('limit', '1000');
  const response = await authFetch<BackendPartido[] | PaginatedResponse<BackendPartido>>(`/partidos?${params.toString()}`);
  const partidos = handlePartidosResponse(response);
  return partidos.map((partido) => mapPartido(partido));
};

export const crearPartidoAmistoso = async (payload: PartidoCreatePayload): Promise<Partido> => {
  const partido = await authFetch<BackendPartido>('/partidos', {
    method: 'POST',
    body: {
      equipo: payload.equipoId,
      equipoLocal: payload.equipoId,
      rival: payload.rival,
      equipoVisitante: payload.rivalId,
      fecha: fechaParaGuardar(payload.fecha, payload.hora),
      ...(payload.lugar ? lugarParaGuardar(payload.lugar) : {}),
      tipo: 'amistoso',
      modalidad: payload.modalidad,
      categoria: payload.categoria,
    },
  });

  return mapPartido(partido, payload.equipoId);
};

export const actualizarPartido = async (
  partidoId: string,
  payload: PartidoUpdatePayload,
  equipoId?: string
): Promise<Partido> => {
  const body: Record<string, unknown> = { ...payload };

  if (payload.estado !== undefined) {
    body.estado = mapEstadoPartidoToBackend(payload.estado);
  }

  if (payload.escenario !== undefined && payload.ubicacion === undefined) {
    body.ubicacion = payload.escenario;
  }

  // El modelo no tiene `hora`: día y hora viajan juntos en `fecha`.
  if (payload.fecha && payload.hora) body.fecha = fechaParaGuardar(payload.fecha, payload.hora);
  delete body.hora;

  delete body.escenario;

  const partido = await authFetch<BackendPartido>(`/partidos/${partidoId}`, {
    method: 'PUT',
    body,
  });

  return mapPartido(partido, equipoId);
};

export const getAlineacion = (partidoId: string) =>
  authFetch<JugadorPartido[]>(`/jugador-partido?partido=${partidoId}`);

/**
 * OJO: el backend no expone un PUT masivo por partido — `PUT /jugador-partido/:id` espera el id
 * de un JugadorPartido, no el del partido, así que esto respondía 404 y los cambios de rol nunca
 * se guardaban. Se reemplazó por altas/bajas/updates individuales desde ModalAlineacionPartido.
 * @deprecated usar crearJugadorPartido / eliminarJugadorPartido / actualizarJugadorPartido.
 */
export const guardarAlineacion = (partidoId: string, payload: AlineacionPayload) =>
  authFetch<JugadorPartido[]>(`/jugador-partido/${partidoId}`, {
    method: 'PUT',
    body: payload,
  });

export const actualizarJugadorPartido = (
  jugadorPartidoId: string,
  body: Partial<{ rol: 'jugador' | 'entrenador'; estado: string }>,
) =>
  authFetch<JugadorPartidoResumen>(`/jugador-partido/${jugadorPartidoId}`, {
    method: 'PUT',
    body,
  });

export const registrarAsistencia = (jugadorPartidoId: string, payload: AsistenciaPayload) =>
  authFetch<JugadorPartido>(`/jugador-partido/${jugadorPartidoId}/asistencia`, {
    method: 'PATCH',
    body: payload,
  });

export const crearJugadorPartido = (payload: JugadorPartidoCreatePayload) =>
  authFetch<JugadorPartidoResumen>('/jugador-partido', {
    method: 'POST',
    body: payload,
  });

export const eliminarJugadorPartido = (jugadorPartidoId: string) =>
  authFetch<void>(`/jugador-partido/${jugadorPartidoId}`, { method: 'DELETE' });

export const obtenerJugadoresDePartido = (partidoId: string) =>
  authFetch<JugadorPartidoResumen[]>(`/jugador-partido?partido=${partidoId}`);

export const actualizarEstadisticasEquipoPartido = (
  partidoId: string,
  equipoId: string,
  creadoPor: string = 'usuario',
) =>
  authFetch<void>(`/estadisticas/equipo-partido/actualizar`, {
    method: 'POST',
    body: {
      partidoId,
      equipoId,
      creadoPor,
    },
  });

export const getPartidoDetallado = (partidoId: string) =>
  authFetch<PartidoDetallado>(`/partidos/${partidoId}`);

// Ranked match detail: includes teams and per-player snapshots
export type RankedMatchPlayer = {
  _id: string;
  playerId: { _id: string; nombre?: string; alias?: string } | string;
  preRating?: number;
  postRating?: number;
  delta?: number;
  teamColor?: 'rojo' | 'azul' | null;
};

export type RankedMatchTeam = {
  _id: string;
  color: 'rojo' | 'azul';
  players: Array<{ _id: string; nombre?: string; alias?: string } | string>;
};

export const getRankedMatchDetail = (partidoId: string) =>
  authFetch<{ ok: boolean; partido: any; teams: RankedMatchTeam[]; players: RankedMatchPlayer[] }>(`/ranked/match/${partidoId}`);

export const obtenerSetsDePartido = (partidoId: string) =>
  authFetch<SetPartido[]>(`/set-partido?partido=${partidoId}`);

export const crearSetPartido = (partidoId: string, payload: Omit<CrearSetPayload, 'partido'>) =>
  authFetch<SetPartido>('/set-partido', {
    method: 'POST',
    body: { ...payload, partido: partidoId },
  });

export const actualizarSetPartido = (setId: string, payload: ActualizarSetPayload) =>
  authFetch<SetPartido>(`/set-partido/${setId}`, {
    method: 'PUT',
    body: payload,
  });

export const eliminarSetPartido = (setId: string) =>
  authFetch<void>(`/set-partido/${setId}`, { method: 'DELETE' });

export const recalcularMarcadorPartido = (partidoId: string) =>
  authFetch<PartidoDetallado>(`/partidos/${partidoId}/recalcular-marcador`, { method: 'PUT' });

export const eliminarPartido = (partidoId: string) =>
  authFetch<{ message: string }>(`/partidos/${partidoId}`, { method: 'DELETE' });

export const actualizarModoEstadisticasPartido = (
  partidoId: string,
  modo: 'manual' | 'automatico',
) =>
  authFetch<PartidoDetallado>(`/partidos/${partidoId}`, {
    method: 'PUT',
    body: { modoEstadisticas: modo },
  });

export const actualizarModoVisualizacionPartido = (
  partidoId: string,
  modo: 'manual' | 'automatico',
) =>
  authFetch<PartidoDetallado>(`/partidos/${partidoId}`, {
    method: 'PUT',
    body: { modoVisualizacion: modo },
  });

export const editarPartido = actualizarPartido;

// --- Estadisticas Jugador Set ---
export type EstadisticasJugadorSet = {
  _id: string;
  set: string;
  jugadorPartido: string;
  jugador: string;
  equipo: string;
  throws: number;
  hits: number;
  outs: number;
  catches: number;
};

export const obtenerEstadisticasJugadorSet = (query: {
  set?: string;
  jugadorPartido?: string;
  jugador?: string;
  equipo?: string;
}) => {
  const params = new URLSearchParams();
  if (query.set) params.set('set', query.set);
  if (query.jugadorPartido) params.set('jugadorPartido', query.jugadorPartido);
  if (query.jugador) params.set('jugador', query.jugador);
  if (query.equipo) params.set('equipo', query.equipo);
  return authFetch<EstadisticasJugadorSet[]>(`/estadisticas/jugador-set?${params.toString()}`);
};

export const crearEstadisticaJugadorSet = (payload: {
  set: string;
  jugadorPartido: string;
  jugador: string;
  equipo: string;
  throws?: number;
  hits?: number;
  outs?: number;
  catches?: number;
}) =>
  authFetch<EstadisticasJugadorSet>(`/estadisticas/jugador-set`, {
    method: 'POST',
    body: payload,
  });

export const actualizarEstadisticaJugadorSet = (
  id: string,
  payload: Partial<Pick<EstadisticasJugadorSet, 'throws' | 'hits' | 'outs' | 'catches'>>,
) =>
  authFetch<EstadisticasJugadorSet>(`/estadisticas/jugador-set/${id}`, {
    method: 'PUT',
    body: payload,
  });

export const eliminarEstadisticaJugadorSet = (id: string) =>
  authFetch<{ mensaje: string }>(`/estadisticas/jugador-set/${id}`, {
    method: 'DELETE',
  });
