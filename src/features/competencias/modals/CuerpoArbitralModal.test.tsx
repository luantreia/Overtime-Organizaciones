import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CuerpoArbitralModal from './CuerpoArbitralModal';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';
import type { Partido } from '../../../types';

jest.mock('../../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizacionSeleccionada: { id: 'o1' } }) }));
jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

const partido = (id: string, local: string, fecha = '2027-03-06') =>
  ({ id, fecha, hora: '18:00', estado: 'programado', equipoLocal: { id: local, nombre: local }, equipoVisitante: { id: 'x', nombre: 'Rival' } }) as unknown as Partido;
const miembro = (id: string, rol: string) => ({ _id: `m-${id}`, usuarioId: { _id: id, nombre: id }, rol, roles: [rol], estado: 'activo' });

it('muestra a los asignados, los cambia y repite el cuerpo en los partidos del día', async () => {
  const llamadas: any[] = [];
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op?.method === 'PUT') { llamadas.push([url, op.body]); return { ok: true, avisos: ['Beto tiene dos partidos a la misma hora'] }; }
    // Zoe se sumó por email: no está en el staff, pero no se puede perder.
    if (url.includes('?partido=')) return [{ _id: 'a1', usuarioId: { _id: 'Zoe', nombre: 'Zoe' }, rol: 'arbitro', estado: 'activa', permisos: [] }];
    if (url.includes('?fase=')) return [];
    if (url.includes('/administradores')) return [];
    return [miembro('Beto', 'arbitro'), miembro('Dani', 'planillero')];
  });
  const onClose = jest.fn();
  const [p1, p2, otroDia] = [partido('p1', 'Osos'), partido('p2', 'Marvin'), partido('p3', 'Titanes', '2027-03-13')];
  render(
    <MemoryRouter><ToastProvider>
      <CuerpoArbitralModal isOpen onClose={onClose} partido={p1} partidosDeLaFase={[p1, p2, otroDia]} faseId="f1" onOtrosAccesos={jest.fn()} />
    </ToastProvider></MemoryRouter>,
  );
  expect(await screen.findByLabelText('Árbitro principal')).toHaveValue('Zoe');
  expect(screen.queryByText(/Titanes/)).toBeNull();
  fireEvent.change(screen.getByLabelText('Segundo árbitro'), { target: { value: 'Beto' } });
  fireEvent.change(screen.getByLabelText('Planillero'), { target: { value: 'Dani' } });
  fireEvent.click(screen.getByLabelText('Todos (1)'));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar en 2 partidos' }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(llamadas).toEqual([['/asignaciones-partido/cuerpo', {
    partidos: ['p1', 'p2'],
    puestos: [{ rol: 'arbitro', usuarioId: 'Zoe' }, { rol: 'arbitro_segundo', usuarioId: 'Beto' }, { rol: 'planillero', usuarioId: 'Dani' }],
  }]]);
  expect(await screen.findByText(/dos partidos a la misma hora/)).toBeInTheDocument();
});
