import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import BajaEquipoModal from './BajaEquipoModal';
import { authFetch } from '../../../shared/utils/authFetch';

expect.extend(toHaveNoViolations);
jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
jest.mock('../../../shared/components/Toast/ToastProvider', () => ({ useToast: () => ({ addToast: jest.fn() }) }));
const mock = authFetch as jest.Mock;

const abrir = (regla = 'segun_lo_jugado') => {
  const pedidos: unknown[] = [];
  mock.mockImplementation(async (url: string, op?: { method?: string; body?: unknown }) => {
    if (!op?.method) return { regla, jugados: 2, faltan: 3, jugoLaMitad: false };
    pedidos.push([op.method, url, op.body]);
    return {};
  });
  const onClose = jest.fn();
  render(<BajaEquipoModal fase={{ _id: 'f1', nombre: 'Apertura' }} onClose={onClose} equipos={[{ id: 'e1', nombre: 'Linces', seBajo: false }, { id: 'e2', nombre: 'Zorros', seBajo: true }]} />);
  return { pedidos, onClose };
};
const elegir = () => fireEvent.change(screen.getByLabelText('¿Qué equipo se baja?'), { target: { value: 'e1' } });

it('propone lo que dice la regla, explica qué pasa y deja elegir otra cosa', async () => {
  const { pedidos, onClose } = abrir();
  expect(screen.getByRole('button', { name: 'Bajar equipo' })).toBeDisabled();
  elegir();
  // Jugó menos de la mitad: con esa regla, no cuenta ninguno.
  expect(await screen.findByRole('button', { name: /No cuenta ninguno La regla del torneo/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText(/No cuentan los 2 partidos que jugó/)).toBeInTheDocument();
  expect(await axe(document.body)).toHaveNoViolations();
  fireEvent.click(screen.getByRole('button', { name: /Pierde los que le faltan El rival gana 3 partidos/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Bajar a Linces' }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(pedidos).toEqual([['POST', '/fases/f1/bajas/e1', { regla: 'pierde_lo_que_falta' }]]);
});

it('deshace una baja', async () => {
  const { pedidos, onClose } = abrir();
  expect(screen.queryByRole('option', { name: 'Zorros' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer la baja de Zorros' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(pedidos).toEqual([['DELETE', '/fases/f1/bajas/e2', undefined]]);
});

it('si no se puede, muestra el motivo', async () => {
  const { onClose } = abrir('pierde_lo_que_falta');
  elegir();
  await screen.findByRole('button', { name: /Pierde los que le faltan La regla del torneo/ });
  mock.mockRejectedValue(new Error('El equipo está jugando un partido ahora.'));
  fireEvent.click(screen.getByRole('button', { name: 'Bajar a Linces' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('jugando un partido');
  expect(onClose).not.toHaveBeenCalled();
});
