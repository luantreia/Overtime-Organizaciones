import { avisoDeCierre } from './avisoDeCierre';

const cruces = { fase: 'f', nombre: 'Playoffs', partidos: 3, estado: 'armados' as const, aviso: null };

test('cuenta qué se armó y qué falta', () => {
  expect(avisoDeCierre({ ganadores: 4, cruces: [cruces] })).toMatchObject({
    type: 'success', message: 'Armamos los cruces de Playoffs: 3 partidos. Falta ponerles día y sede.',
  });
  expect(avisoDeCierre({ campeon: 'Osos', cruces: [] }).message).toBe('Salió campeón Osos.');
  expect(avisoDeCierre({}).message).toBeUndefined();
});

test('si hay algo para revisar lo muestra como advertencia', () => {
  expect(avisoDeCierre({ cruces: [{ ...cruces, estado: 'pendiente', partidos: 0, aviso: 'Empataron.' }] }))
    .toMatchObject({ type: 'warning', message: 'Empataron.' });
});
