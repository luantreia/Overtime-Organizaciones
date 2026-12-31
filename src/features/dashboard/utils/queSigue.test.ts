import type { Partido } from '../../../types';
import { queSigue, type DatosCompetencia } from './queSigue';

const ahora = new Date('2027-03-06T15:00:00');
const equipo = (nombre: string) => ({ id: nombre, nombre });
const p = (extra: Partial<Partido>): Partido => ({ id: Math.random().toString(), fecha: '2027-03-06', hora: '10:00', rival: '', estado: 'programado', faseId: 'f1', equipoLocal: equipo('Osos'), equipoVisitante: equipo('Lobos'), ...extra } as Partido);
const liga = (partidos: Partido[], extra: Partial<DatosCompetencia> = {}, fase = {}): DatosCompetencia => ({
  competencia: { _id: 'c1', nombre: 'Foam Mixto' } as DatosCompetencia['competencia'], gestiona: true, partidos,
  detalle: { temporadas: [{ _id: 't1', competencia: 'c1', nombre: '2027', estado: 'en_curso', participaciones: [], fases: [{ _id: 'f1', temporada: 't1', nombre: 'Regular', tipo: 'liga', estado: 'en_curso', participaciones: [{}, {}] as never, ...fase }] }] }, ...extra,
});
const jornada = (_id: string, inicio: string, extra = {}) => ({ _id, nombre: 'Jornada', fechaInicio: new Date(inicio).toISOString(), fechaFin: new Date(+new Date(inicio) + 4 * 3600000).toISOString(), lugar: '', partidos: 4, enPie: 4, jugados: 0, sinPrincipal: 0, sinAvisar: 0, categorias: [], ...extra });
const ver = (datos: DatosCompetencia[], jornadas: ReturnType<typeof jornada>[] = [], solicitudes = 0) => queSigue({ datos, jornadas: { sinFecha: 0, atrasados: 0, jornadas }, solicitudes, ahora });
const ids = (r: ReturnType<typeof ver>) => r.pasos.map((x) => x.id);

it('ordena de lo urgente a lo que puede esperar, y separa lo de hoy', () => {
  const r = ver(
    [liga([p({}), p({ hora: '14:30' }), p({ estado: 'suspendido' }), p({ fechaAConfirmar: true }), p({ fechaAConfirmar: true, equipoLocal: undefined })])],
    [jornada('lejos', '2027-05-01T10:00', { sinPrincipal: 4 }), jornada('sig', '2027-03-13T10:00', { sinAvisar: 3, sinPrincipal: 2 }), jornada('hoy', '2027-03-06T10:00')], 1,
  );
  expect(r.hoy.map((j) => j._id)).toEqual(['hoy']);
  expect(r.proximas.map((j) => j._id)).toEqual(['sig', 'lejos']);
  expect(ids(r)).toEqual(['resultados', 'avisar-sig', 'solicitudes', 'arbitros-sig', 'suspendidos', 'sin-fecha']);
  // El de las 14:30 todavía puede estar jugándose; la final sin rivales no se puede programar.
  expect(r.pasos[0]).toMatchObject({ titulo: '1 partido sin resultado', detalle: 'Osos vs Lobos' });
  expect(r.pasos[1].detalle).toMatch(/^Jornada del sábado,? 13 de marzo$/);
  expect(r.pasos[5]).toMatchObject({ titulo: '1 partido sin fecha', href: '/jornadas/sig' });
});

it('pide cerrar la fase cuando se jugó todo, y sortear cuando hay equipos y ningún partido', () => {
  expect(ids(ver([liga([p({ estado: 'finalizado' }), p({ estado: 'cancelado' })])]))).toEqual(['cerrar-f1']);
  expect(ids(ver([liga([p({ estado: 'finalizado' })], {}, { estado: 'finalizada' })]))).toEqual([]);
  expect(ids(ver([liga([])]))).toEqual(['sortear-f1']);
  expect(ids(ver([liga([], {}, { participaciones: [] })]))).toEqual(['sin-equipos-f1']);
});

it('no pide nada de una liga que sólo mira, ni anuncia una jornada suspendida', () => {
  const r = ver([liga([p({}), p({ hora: '20:00' })], { gestiona: false })], [jornada('hoy', '2027-03-06T10:00', { enPie: 0 })]);
  expect(r.pasos).toEqual([]);
  expect(r.hoy).toEqual([]);
  expect(r.sueltosHoy).toBe(2);
});
