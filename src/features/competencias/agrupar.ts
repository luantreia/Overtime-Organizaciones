import type { BackendCompetencia } from './services/competenciasService';

export type Grupo = { id: string; nombre: string; esGrupo: boolean; categorias: BackendCompetencia[] };

const MODALIDADES = ['Foam', 'Cloth'];
const CATEGORIAS = ['Masculino', 'Femenino', 'Mixto', 'Libre'];
const lugar = (c: BackendCompetencia) => MODALIDADES.indexOf(c.modalidad ?? '') * 10 + CATEGORIAS.indexOf(c.categoria ?? '');

/** Una LoD: todas llevan ranking de jugadores. No tiene ediciones, va por cuartos del año. */
export const esLod = (g: Pick<Grupo, 'categorias'>) => g.categorias.every((c) => c.rankedEnabled);

/** Junta las categorías de una misma competencia. La que no pertenece a ninguna queda sola. */
export function agrupar(competencias: BackendCompetencia[]): Grupo[] {
  const grupos = new Map<string, Grupo>();
  for (const c of competencias) {
    const id = c.certamen?._id ?? c._id;
    const g = grupos.get(id) ?? { id, nombre: c.certamen?.nombre ?? c.nombre ?? 'Competencia', esGrupo: !!c.certamen, categorias: [] };
    g.categorias.push(c);
    grupos.set(id, g);
  }
  return [...grupos.values()].map((g) => ({ ...g, categorias: [...g.categorias].sort((a, b) => lugar(a) - lugar(b)) }));
}
