import { construirEnlaces, derivarRondas, type PartidoDeLlave } from './derivarRondas';

const p = (id: string, etapa: string, extra: Partial<PartidoDeLlave> = {}): PartidoDeLlave => ({ id, etapa, posicionBracket: 0, ...extra });
const va = (partido: string, slot: 'local' | 'visitante') => ({ avanzaGanadorA: { partido, slot } });

describe('llave generada por el sistema', () => {
  it('conecta los partidos aunque todavía no se sepa quién juega', () => {
    const rondas = derivarRondas([
      p('f', 'final', { llave: 'ganadores', ronda: 2 }),
      p('s2', 'semifinal', { llave: 'ganadores', ronda: 1, posicionBracket: 1, equipoLocalId: 'b', ...va('f', 'visitante') }),
      p('s1', 'semifinal', { llave: 'ganadores', ronda: 1, equipoLocalId: 'a', ...va('f', 'local') }),
    ]);
    expect(rondas.map((r) => r.partidos.map((x) => x.id))).toEqual([['s1', 's2'], ['f']]);
    expect(construirEnlaces(rondas).get('f')).toEqual({ padreLocalId: 's1', padreVisitanteId: 's2' });
  });

  it('en doble eliminación separa las dos llaves y muestra el desempate sólo si se juega', () => {
    const llave = (desempate: Partial<PartidoDeLlave>) => derivarRondas([
      p('g2', 'final', { llave: 'gran_final', ronda: 2, condicional: true, ...desempate }),
      p('g1', 'final', { llave: 'gran_final', ronda: 1 }),
      p('l2', 'otro', { llave: 'perdedores', ronda: 3 }),
      p('l1', 'otro', { llave: 'perdedores', ronda: 2 }),
      p('w2', 'final', { llave: 'ganadores', ronda: 2 }),
      p('w1', 'semifinal', { llave: 'ganadores', ronda: 1 }),
    ]);
    expect(llave({}).map((r) => [r.label, r.partidos.map((x) => x.id)])).toEqual([
      ['Ganadores · Semifinales', ['w1']], ['Ganadores · Final', ['w2']],
      ['Perdedores · Ronda 1', ['l1']], ['Perdedores · Ronda 2', ['l2']], ['Gran final', ['g1']],
    ]);
    expect(llave({ equipoLocalId: 'a' }).at(-1)!.partidos.map((x) => x.id)).toEqual(['g1', 'g2']);
  });

  it('en una cargada a mano sigue deduciendo de quién viene cada equipo', () => {
    const rondas = derivarRondas([
      p('s1', 'semifinal', { equipoLocalId: 'a', equipoVisitanteId: 'b' }),
      p('f', 'final', { equipoLocalId: 'a', equipoVisitanteId: 'c' }),
    ]);
    expect(construirEnlaces(rondas).get('f')).toEqual({ padreLocalId: 's1', padreVisitanteId: undefined });
  });
});
