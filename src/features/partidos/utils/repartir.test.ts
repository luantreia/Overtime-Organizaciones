import type { Partido } from '../../../types';
import { repartir } from './repartir';

const ahora = new Date(2027, 2, 6, 12);
const p = (id: string, x: Partial<Partido>) => ({ id, fecha: '2027-03-13', hora: '10:00', estado: 'programado', competencia: { id: 'c', nombre: 'Masculina' }, ...x }) as Partido;
const ids = (l: Partido[]) => l.map((x) => x.id);

it('reparte por lo que falta hacer y ordena cada pestaña', () => {
  const r = repartir([
    p('b', {}), p('a', { hora: '09:00' }), p('ya', { estado: 'en_juego', fecha: '2027-03-20' }), p('hoy', { fecha: '2027-03-06' }),
    p('sf10', { fechaAConfirmar: true, fechaLiga: 'Fecha 10' }), p('sf2', { fechaAConfirmar: true, fechaLiga: 'Fecha 2' }), p('sin', { fechaAConfirmar: true }), p('susp', { estado: 'suspendido' }),
    p('viejo', { estado: 'finalizado', fecha: '2026-11-01' }), p('ult', { estado: 'finalizado', fecha: '2027-03-01' }), p('nn', { estado: 'finalizado', fecha: '2027-03-05', fechaAConfirmar: true }), p('can', { estado: 'cancelado', fecha: '2027-02-01' }),
  ], ahora, false);
  expect(ids(r.proximos)).toEqual(['ya', 'hoy', 'a', 'b']);
  expect(ids(r['sin-fecha'])).toEqual(['susp', 'sf2', 'sf10', 'sin']);
  expect(ids(r.jugados)).toEqual(['ult', 'can', 'viejo', 'nn']);
  expect(r.grupos('proximos', 9).map((g) => [g.titulo, g.partidos.length])).toEqual([['Jugándose ahora', 1], [expect.stringMatching(/^Hoy, sábado/), 1], [expect.stringMatching(/^Sábado.* 13 de marzo$/), 2]]);
  expect(r.grupos('sin-fecha', 9).map((g) => g.titulo)).toEqual(['Suspendidos', 'Fecha 2', 'Fecha 10', 'Por programar']);
  expect(r.grupos('jugados', 9)[2].titulo).toMatch(/2026/);
  expect(r.grupos('proximos', 1)).toHaveLength(1);
});

it('con varias ligas no junta la Fecha 1 de una con la de otra', () => {
  const r = repartir([p('m', { fechaAConfirmar: true, fechaLiga: 'Fecha 1' }), p('x', { fechaAConfirmar: true, fechaLiga: 'Fecha 1', competencia: { id: 'x', nombre: 'Mixta' } }), p('m2', { fechaAConfirmar: true, fechaLiga: 'Fecha 1' })], ahora, true);
  expect(r.grupos('sin-fecha', 9).map((g) => [g.titulo, ids(g.partidos)])).toEqual([['Masculina, Fecha 1', ['m', 'm2']], ['Mixta, Fecha 1', ['x']]]);
});
