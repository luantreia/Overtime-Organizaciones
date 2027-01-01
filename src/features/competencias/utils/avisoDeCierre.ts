import type { CrucesArmados, PromocionArmada } from '../services/fasesService';

type Cierre = { ganadores?: number; campeon?: string | null; cruces?: CrucesArmados[]; promocion?: PromocionArmada | null };

const partidos = (n: number) => (n === 1 ? '1 partido' : `${n} partidos`);

/** Qué pasó al cerrar una fase, en palabras. Con algo para revisar, el aviso dura más. */
export function avisoDeCierre({ ganadores, campeon, cruces = [], promocion }: Cierre = {}) {
  const lineas = campeon ? [`Salió campeón ${campeon}.`] : [];
  for (const c of cruces) {
    if (c.estado === 'armados') lineas.push(`Armamos los cruces de ${c.nombre}: ${partidos(c.partidos)}. Falta ponerles día y sede.`);
    if (c.estado === 'actualizados') lineas.push(`Actualizamos los equipos en los cruces de ${c.nombre}.`);
    if (c.aviso) lineas.push(c.aviso);
  }
  if (promocion?.partidos) lineas.push(`Armamos ${partidos(promocion.partidos)} de promoción. Falta ${promocion.partidos === 1 ? 'ponerle' : 'ponerles'} día y sede.`);
  if (promocion?.aviso) lineas.push(promocion.aviso);
  if (!lineas.length && ganadores) lineas.push('Los clasificados ya están en la fase que sigue.');
  const revisar = !!promocion?.aviso || cruces.some((c) => c.aviso);
  return {
    type: revisar ? 'warning' as const : 'success' as const,
    title: 'Fase finalizada',
    message: lineas.join(' ') || undefined,
    duration: revisar ? 12000 : 6000,
  };
}
