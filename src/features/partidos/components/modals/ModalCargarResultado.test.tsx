import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ModalCargarResultado from './ModalCargarResultado';
import { actualizarPartido } from '../../services/partidoService';
import type { Partido } from '../../../../types';

jest.mock('../../services/partidoService', () => ({ actualizarPartido: jest.fn() }));

const partido = { id: 'p1', fecha: '2027-03-06', hora: '10:00', estado: 'programado', localNombre: 'Osos', visitanteNombre: 'Lobos', marcadorLocal: 0, marcadorVisitante: 0 } as unknown as Partido;
const abrir = (extra: Partial<Partido> = {}) => {
  const onGuardado = jest.fn();
  render(<ModalCargarResultado partido={{ ...partido, ...extra }} onClose={() => {}} onGuardado={onGuardado} onEstadisticas={() => {}} />);
  return onGuardado;
};
const poner = (nombre: string, valor: string) => fireEvent.change(screen.getByLabelText(nombre), { target: { value: valor } });
const guardar = () => screen.getByRole('button', { name: 'Guardar resultado' });

beforeEach(() => (actualizarPartido as jest.Mock).mockReset().mockResolvedValue({}));

it('pide los dos números y deja el partido terminado', async () => {
  const onGuardado = abrir();
  expect(guardar()).toBeDisabled();
  poner('Osos', '3');
  expect(guardar()).toBeDisabled();
  poner('Lobos', '1');
  fireEvent.click(guardar());
  await waitFor(() => expect(onGuardado).toHaveBeenCalled());
  expect(actualizarPartido).toHaveBeenCalledWith('p1', { estado: 'finalizado', marcadorLocal: 3, marcadorVisitante: 1, marcadorModificadoManualmente: true });
});

it('si no tenía fecha, pregunta qué día se jugó; si falla, lo dice y no cierra', async () => {
  (actualizarPartido as jest.Mock).mockRejectedValue(new Error('Sin conexión'));
  const onGuardado = abrir({ fechaAConfirmar: true });
  poner('Osos', '2');
  poner('Lobos', '2');
  poner('Qué día se jugó', '2027-03-13');
  fireEvent.click(guardar());
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
  expect(actualizarPartido).toHaveBeenCalledWith('p1', expect.objectContaining({ fecha: '2027-03-13', fechaConfirmada: true }));
  expect(onGuardado).not.toHaveBeenCalled();
});
