import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ModalBulkEditFechasPartidos from './ModalBulkEditFechasPartidos';
import { actualizarPartido } from '../../services/partidoService';

jest.mock('../../services/partidoService', () => ({ actualizarPartido: jest.fn() }));
jest.mock('../../../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizacionSeleccionada: null }) }));
jest.mock('../../../../shared/features/sedes/SelectorSede', () => ({
  __esModule: true, default: () => null, LUGAR_VACIO: { sede: '', cancha: '', ubicacion: '' }, lugarParaGuardar: () => ({}),
}));

const partidos = [
  { id: 'p1', fecha: '2026-11-21', hora: '18:00', rival: 'A', estado: 'programado' },
  { id: 'p2', fecha: '2026-11-22', hora: undefined, rival: 'B', estado: 'programado' },
] as any;

const aplicar = async (etiqueta: 'Día' | 'Hora', valor: string) => {
  render(<ModalBulkEditFechasPartidos isOpen partidos={partidos} onClose={() => {}} onUpdated={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
  fireEvent.click(screen.getByRole('button', { name: 'Seguir (2)' }));
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(actualizarPartido).toHaveBeenCalledTimes(2));
  return (actualizarPartido as jest.Mock).mock.calls.map(([, d]) => [d.fecha, d.hora]);
};

it('cambiar sólo el día conserva la hora de cada partido', async () => {
  expect(await aplicar('Día', '2026-12-05')).toEqual([['2026-12-05', '18:00'], ['2026-12-05', undefined]]);
});

it('cambiar sólo la hora conserva el día de cada partido', async () => {
  expect(await aplicar('Hora', '20:00')).toEqual([['2026-11-21', '20:00'], ['2026-11-22', '20:00']]);
});

it('numera los elegidos dentro de su liga', async () => {
  render(<ModalBulkEditFechasPartidos isOpen partidos={partidos} onClose={() => {}} onUpdated={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
  fireEvent.click(screen.getByRole('button', { name: 'Seguir (2)' }));
  fireEvent.change(screen.getByLabelText('Número de fecha'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(actualizarPartido).toHaveBeenCalledWith('p2', { jornada: 'Fecha 2' }));
});
