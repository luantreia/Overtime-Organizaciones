import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import JugadoresTemporadaModal from './JugadoresTemporadaModal';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const pedir = authFetch as jest.Mock;

test('si no se puede cargar el plantel lo dice, y al reintentar lo muestra', async () => {
  pedir.mockImplementation((url: string) => (url.includes('/opciones') ? Promise.reject(new Error('403')) : Promise.resolve([])));
  render(
    <ToastProvider>
      <JugadoresTemporadaModal isOpen onClose={() => undefined} participacion={{ _id: 'p1', equipo: { _id: 'e1', nombre: 'Osos' } } as any} />
    </ToastProvider>,
  );
  expect(await screen.findByText('No pudimos cargar los jugadores de Osos.')).toBeTruthy();
  expect(screen.queryByText(/Todo el plantel/)).toBeNull();

  pedir.mockImplementation((url: string) => Promise.resolve(url.includes('/opciones') ? [{ _id: 'c1', jugador: { _id: 'j1', nombre: 'Ana' } }] : []));
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Ana')).toBeTruthy();
});

test('anota a los elegidos de una vez, sin mandar un pedido por jugador', async () => {
  pedir.mockReset().mockImplementation((url: string) => {
    if (url.includes('/opciones')) return Promise.resolve([{ _id: 'c1', jugador: { _id: 'j1', nombre: 'Ana' } }, { _id: 'c2', jugador: { _id: 'j2', nombre: 'Eva' } }]);
    return Promise.resolve(url.includes('/lote') ? { cantidad: 2, pendiente: false } : []);
  });
  render(
    <ToastProvider>
      <JugadoresTemporadaModal isOpen onClose={() => undefined} participacion={{ _id: 'p1', equipo: { _id: 'e1', nombre: 'Osos' } } as any} />
    </ToastProvider>,
  );
  await screen.findByText('Ana');
  fireEvent.click(screen.getByText('Marcar todos'));
  fireEvent.click(screen.getByRole('button', { name: /^Anotar/ }));
  await waitFor(() => expect(pedir.mock.calls.filter(([, o]) => o?.method === 'POST')).toEqual([
    ['/jugador-temporada/lote', { method: 'POST', body: { participacionTemporada: 'p1', jugadoresEquipo: ['c1', 'c2'] } }],
  ]));
});
