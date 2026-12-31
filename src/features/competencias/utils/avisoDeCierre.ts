import type { CrucesArmados } from '../services/fasesService';

type Cierre = { ganadores?: number; campeon?: string | null; cruces?: CrucesArmados[] };

const partidos = (n: number) => (n === 1 ? '1 partido' : `${n} partidos`);

/** Qué pasó al cerrar una fase, en palabras. Con algo para revisar, el aviso dura más. */
export function avisoDeCierre({ ganadores, campeon, cruces = [] }: Cierre = {}) {
  const lineas = campeon ? [`Salió campeón ${campeon}.`] : [];
  for (const c of cruces) {
    if (c.estado === 'armados') lineas.push(`Armamos los cruces de ${c.nombre}: ${partidos(c.partidos)}. Falta ponerles día y sede.`);
    if (c.estado === 'actualizados') lineas.push(`Actualizamos los equipos en los cruces de ${c.nombre}.`);
    if (c.aviso) lineas.push(c.aviso);
  }
  if (!lineas.length && ganadores) lineas.push('Los clasificados ya están en la fase que sigue.');
  const revisar = cruces.some((c) => c.aviso);
  return {
    type: revisar ? 'warning' as const : 'success' as const,
    title: 'Fase finalizada',
    message: lineas.join(' ') || undefined,
    duration: revisar ? 12000 : 6000,
  };
}
