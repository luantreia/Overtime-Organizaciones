import type { Partido } from '../../../types';

/** Todavía no se cerró: se le puede cargar cuánto salió. */
export const faltaResultado = (p: Partido): boolean => p.estado !== 'finalizado' && p.estado !== 'cancelado';
