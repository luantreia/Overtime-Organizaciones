import { deQuienEs } from './ResumenSolicitud';

const base = { partido: null, set: null, organizacion: null, jugador: null, equipo: { id: 'e', nombre: 'Osos' }, temporada: { id: 't', nombre: '2027', competencia: 'Liga Foam' } };

test('la lista de pedidos dice sobre quién es cada uno', () => {
  expect(deQuienEs({ contexto: { ...base, jugadores: ['Ana', 'Eva'] } })).toBe('2 jugadores · Osos · Liga Foam 2027');
  expect(deQuienEs({ contexto: { ...base, jugador: { id: 'j', nombre: 'Ana' } } })).toBe('Ana · Osos · Liga Foam 2027');
  expect(deQuienEs({})).toBe('');
});
