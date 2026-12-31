import type { Partido } from '../../../types';
import { cuandoSeJuega } from './cuandoSeJuega';

const HORA = 3600000;

/** Todavía no se cerró: se le puede cargar cuánto salió. */
export const faltaResultado = (p: Partido): boolean => p.estado !== 'finalizado' && p.estado !== 'cancelado';

/** Ya se tendría que haber jugado y nadie cargó cuánto salió. */
export function faltaCargar(p: Partido, ahora: Date): boolean {
  if ((p.estado !== 'programado' && p.estado !== 'en_juego') || p.fechaAConfirmar) return false;
  const cuando = cuandoSeJuega(p);
  // Hasta dos horas después puede estar jugándose. Sin hora, recién falta cuando terminó el día.
  return !!cuando && +cuando + (p.hora ? 2 : 24) * HORA < +ahora;
}

export const rivales = (p: Partido) => `${p.equipoLocal?.nombre ?? p.localNombre ?? 'Por definir'} vs ${p.equipoVisitante?.nombre ?? p.visitanteNombre ?? 'Por definir'}`;
