import type { PartidoCategoria, PartidoEtapa, PartidoLlave, PartidoModalidad } from '../../types/modelos.generado';
import type { PartidoEstado, CompetenciaEstado } from '../../types/modelos.generado';
// =====================================================================================
// TYPES CONSOLIDADOS - overtime-gestion-organizaciones
// Ubicación: shared/utils/types/types.ts
// =====================================================================================

// ========================================
// TIPOS GENERALES DE USUARIO Y ENTIDADES
// ========================================

export type RolUsuario = 'manager' | 'adminEquipo' | 'jugador' | 'lector' | 'editor' | 'admin';

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
}

export interface AdminUser {
  _id: string;
  nombre?: string;
  email?: string;
}

// ========================================
// TIPOS DE EQUIPOS Y ORGANIZACIONES
// ========================================

export interface RedesSociales {
  instagram?: string;
  facebook?: string;
  twitter?: string;
  tiktok?: string;
  youtube?: string;
}

export interface Equipo {
  id: string;
  nombre: string;
  logoUrl?: string;
  staff?: string[];
  descripcion?: string;
  redesSociales?: RedesSociales;
}

export interface Organizacion {
  /** Todavía no la avaló ninguna organización reconocida. */
  nueva?: boolean;
  /** Salió de los listados públicos por reportes. */
  oculta?: boolean;
  id: string;
  nombre: string;
  logoUrl?: string;
  descripcion?: string;
  sitioWeb?: string;
  redesSociales?: RedesSociales;
  /** Video de YouTube que Public usa de fondo en el header de la organización. */
  videoFondoUrl?: string;
  permisos: PermisosOrganizacion;
}

export interface PermisosOrganizacion {
  /** Puede todo, y es quien suma gente. */
  esAdmin: boolean;
  creaCompetencias: boolean;
  videos: boolean;
  stats: boolean;
  /** Administra los equipos que le dieron a la organización. */
  equipos: boolean;
  /** Organiza esa competencia. */
  gestiona: (competenciaId?: string) => boolean;
  /** La tiene que ver en las listas. */
  ve: (competenciaId?: string) => boolean;
  /** Planillero o árbitro: trabaja en los partidos que le asignan, desde Overtime Partido. */
  soloPartidos: boolean;
}

// ========================================
// TIPOS DE JUGADORES
// ========================================

export type EstadoJugador = 'activo' | 'pendiente' | 'baja';

export interface Jugador {
  id: string;
  nombre: string;
  tag?: string;
  posicion: string;
  estado: EstadoJugador;
  numeroCamiseta?: number;
  rolEnEquipo?: string;
  rol?: string;
  fechaInicio?: string;
  fechaFin?: string | null;
  contratoId?: string;
  creadoPor?: string;
  administradores?: string[];
  alias?: string;
  genero?: string;
  foto?: string;
  nacionalidad?: string;
}

// ========================================
// TIPOS DE SOLICITUDES DE JUGADORES
// ========================================

export interface SolicitudJugador {
  id: string;
  jugador: Jugador;
  estado: 'pendiente' | 'aceptado' | 'rechazado';
  mensaje?: string;
  origen?: 'equipo' | 'jugador';
  fechaSolicitud?: string;
  solicitadoPor?: string;
  equipo?: { id: string; nombre?: string; creadoPor?: string; administradores?: string[] };
  fechaInicio?: string;
  fechaFin?: string | null;
}

export interface ContratoJugadorResumen {
  id: string;
  jugadorNombre: string;
  estado: string;
  rol?: string;
  origen?: 'equipo' | 'jugador';
  fechaInicio?: string;
  fechaFin?: string | null;
  fechaSolicitud?: string;
  fechaAceptacion?: string;
}

// ========================================
// TIPOS DE COMPETENCIAS Y TEMPORADAS
// ========================================

export interface Competencia {
  id: string;
  nombre: string;
  estado?: CompetenciaEstado;
  faseActual?: string;
  posicionActual?: number;
}

export interface TemporadaJugador {
  id: string;
  nombre?: string;
  competencia: {
    id?: string;
    nombre?: string;
    modalidad?: string;
    categoria?: string;
  };
  equipo: {
    id?: string;
    nombre?: string;
  };
  fechaInicio?: string;
  fechaFin?: string | null;
  estado?: 'activo' | 'baja' | string;
  rol?: string;
  descripcion?: string;
}

export interface EquipoCompetencia {
  id: string;
  equipo: Equipo;
  competencia: Competencia;
  estado: 'pendiente' | 'aceptado' | 'rechazado';
  fixtureUrl?: string;
}

// ========================================
// TIPOS DE PARTIDOS
// ========================================

export type EstadoPartido = PartidoEstado;

export interface SetPartido {
  _id: string;
  numeroSet: number;
  estadoSet: string;
  ganadorSet: string;
  marcadorLocal?: number;
  marcadorVisitante?: number;
  duracionReal?: number;
}

export interface Partido {
  id: string;
  fecha: string;
  hora?: string;
  /** El fixture se arma sin día: `fecha` es un relleno hasta que la organización lo pone. */
  fechaAConfirmar?: boolean;
  rival: string;
  estado: EstadoPartido;
  escenario?: string;
  competencia?: Competencia;
  faseId?: string;
  etapa?: PartidoEtapa | null;
  localNombre?: string;
  visitanteNombre?: string;
  grupo?: string | null;
  division?: string | null;
  posicionBracket?: number;
  /** Sólo en llaves generadas por el sistema. */
  llave?: PartidoLlave | null;
  ronda?: number | null;
  condicional?: boolean;
  avanzaGanadorA?: { partido?: string; slot: 'local' | 'visitante' } | null;
  /** Al guardar un resultado: por qué el ganador no pasó de ronda. */
  avisoLlave?: string;
  /** La tanda dentro de su competencia, p. ej. «Fecha 2». */
  fechaLiga?: string;
  resultado?: {
    puntosEquipo: number;
    puntosRival: number;
  };
  equipoLocal?: {
    id: string;
    nombre: string;
    escudo?: string;
  };
  equipoVisitante?: {
    id: string;
    nombre: string;
    escudo?: string;
  };
  marcadorLocal?: number;
  marcadorVisitante?: number;
  sets?: SetPartido[];
  isRanked?: boolean;
  rojoPlayers?: string[];
  azulPlayers?: string[];
  ratingDeltas?: Array<{ player: string; delta: number }>;
  modalidad?: PartidoModalidad;
  categoria?: PartidoCategoria;
  videoUrl?: string;
}

export interface JugadorPartido {
  id: string;
  partidoId: string;
  jugador: Jugador;
  rol: 'jugador' | 'entrenador';
  confirmoAsistencia?: boolean;
  notas?: string;
  equipo?: string | { _id?: string };
  numero?: number;
}

export interface SolicitudCompetencia {
  id: string;
  competencia: Competencia;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  fechaSolicitud: string;
}

// ========================================
// TIPOS DE ESTADÍSTICAS
// ========================================

export interface EstadisticaJugador {
  jugador: Jugador;
  partidosJugados: number;
  puntosPromedio: number;
  bloqueosPromedio: number;
  efectividad: number;
  faltasPromedio: number;
}

export interface EstadisticaEquipoResumen {
  racha: Array<'W' | 'D' | 'L'>;
  efectividadEquipo: number;
  puntosPorPartido: number;
  posicionActual?: number;
}

export interface DashboardResumen {
  proximosPartidos: Partido[];
  jugadoresActivos: number;
  solicitudesPendientes: number;
  resumenEquipo?: EstadisticaEquipoResumen;
}

export interface Notificacion {
  id: string;
  tipo: 'jugador' | 'competencia' | 'partido' | 'sistema';
  titulo: string;
  descripcion: string;
  fecha: string;
  leida: boolean;
  relacionadoId?: string;
}