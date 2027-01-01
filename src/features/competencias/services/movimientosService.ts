import { authFetch } from '../../../shared/utils/authFetch';
import type { Reglas } from '../movimientos/reglas';

export type EquipoMovido = {
  equipo: string; nombre: string | null;
  /** null: no jugó este torneo. */
  de: string | null;
  /** null: a definir, o no sigue. */
  a: string | null;
  cambio: 'asciende' | 'desciende' | 'baja' | 'a_definir' | 'nuevo' | null;
  motivo: string;
};
export type Movimientos = {
  /** null: el torneo todavía no tiene reglas. */
  reglas: Reglas | null;
  tablaCerrada: boolean;
  partidosPendientes: number;
  confirmado: { en?: string; equipos: { equipo: string; de: string | null; a: string | null; motivo: string }[] } | null;
  /** El próximo torneo del año. null: lo que sigue es la próxima edición. */
  proximo: { _id: string; nombre: string } | null;
  resultado: {
    equipos: EquipoMovido[];
    promocion: { divisiones: [string, string]; arriba: string; abajo: string; ganador: string | null; falta: 'jugar' | 'desempate' | null }[];
    divisiones: { nombre: string; habia: number; quedan: number }[];
    lugaresSinCubrir: { division: string; lugares: number; esperaPromocion: boolean }[];
    empates: { division: string; equipos: string[] }[];
    crucesDistintos: boolean;
  } | null;
};
export type Afectado = { equipo: string; nombre: string | null; antes: string | null; despues: string | null };

/** `bajas`: equipos que no siguen y todavía figuran inscriptos. No guarda nada. */
export const getMovimientos = (faseId: string, bajas: string[] = []) =>
  authFetch<Movimientos>(`/fases/${faseId}/movimientos${bajas.length ? `?bajas=${bajas.join(',')}` : ''}`);

/** Con el torneo empezado contesta 409 CONFIRMAR y dice a quién afecta: `confirmar` lo guarda igual. */
export const guardarReglas = (faseId: string, reglas: Reglas, confirmar = false) =>
  authFetch<{ reglas: Reglas; cambio: boolean }>(`/fases/${faseId}/movimientos`, { method: 'PUT', body: { ...reglas, confirmar } });

export const confirmarMovimientos = (faseId: string, body: { bajas: string[]; ubicaciones: { equipo: string; division: string }[] }) =>
  authFetch<{ proximo: { _id: string; nombre: string } | null }>(`/fases/${faseId}/movimientos/confirmar`, { method: 'POST', body });

/** `faltan`: los que tendría que jugar todavía. */
export type ResumenBaja = { regla: Reglas['bajaEnCurso']; jugados: number; faltan: number; jugoLaMitad: boolean };
export const verBaja = (faseId: string, equipoId: string) => authFetch<ResumenBaja>(`/fases/${faseId}/bajas/${equipoId}`);
export const bajarEquipo = (faseId: string, equipoId: string, regla: Reglas['bajaEnCurso']) =>
  authFetch<{ efecto: 'perdido' | 'anulado'; partidos: number }>(`/fases/${faseId}/bajas/${equipoId}`, { method: 'POST', body: { regla } });
export const deshacerBaja = (faseId: string, equipoId: string) =>
  authFetch<{ partidos: number }>(`/fases/${faseId}/bajas/${equipoId}`, { method: 'DELETE' });
