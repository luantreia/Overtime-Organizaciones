import type { Partido } from '../../../types';
import { fechaDePartido } from '../../../shared/utils/fechaPartido';

type ConFecha = Pick<Partido, 'fecha' | 'hora'>;

/** Momento de un partido ya mapeado, que trae día y hora locales por separado. */
export const cuandoSeJuega = (p: ConFecha): Date | null =>
  fechaDePartido(p.hora ? `${p.fecha}T${p.hora}` : p.fecha);

/** Orden cronológico. */
export const porMomento = (a: ConFecha, b: ConFecha): number =>
  (cuandoSeJuega(a)?.getTime() ?? 0) - (cuandoSeJuega(b)?.getTime() ?? 0);
