import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    if (url.includes('?fase=') || url.includes('/designaciones/')) return [];
    if (url.startsWith('/fases/')) return { _id: 'f1' };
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
  const puestos = [{ rol: 'arbitro', usuarioId: 'Zoe' }, { rol: 'arbitro_segundo', usuarioId: 'Beto' }, { rol: 'planillero', usuarioId: 'Dani' }];
  expect(llamadas).toEqual([['/asignaciones-partido/cuerpo', {
    partidos: ['p1'], puestos, equipos: [],
  }], ['/asignaciones-partido/cuerpo', { partidos: ['p2'], puestos }]]);
  expect(await screen.findByText(/dos partidos a la misma hora/)).toBeInTheDocument();
});

it('designa un equipo que no juega, con lo que dice el reglamento, y deja de ofrecer esos lugares', async () => {
  const llamadas: any[] = [];
  const pt = (id: string) => ({ _id: `pf-${id}`, participacionTemporada: { _id: `pt-${id}`, equipo: { _id: id, nombre: id } } });
  const regla = [{ puestos: [{ rol: 'arbitro_linea', cantidad: 2 }, { rol: 'cronometrista', cantidad: 1 }] }];
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op?.method === 'PUT') { llamadas.push(op.body); return { ok: true, avisos: [] }; }
    if (url.includes('/participacion-fase')) return [pt('Osos'), pt('x'), pt('Lobos')];
    if (url.startsWith('/fases/')) return { _id: 'f1', configuracion: { arbitraje: { equipos: regla, sortearConFixture: false } } };
    if (url.includes('/miembros')) return [miembro('Beto', 'arbitro')];
    return [];
  });
  const onClose = jest.fn();
  const p1 = partido('p1', 'Osos');
  render(
    <MemoryRouter><ToastProvider>
      <CuerpoArbitralModal isOpen onClose={onClose} partido={p1} partidosDeLaFase={[p1]} faseId="f1" onOtrosAccesos={jest.fn()} />
    </ToastProvider></MemoryRouter>,
  );
  expect(await screen.findByLabelText('Juez de línea 4')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '+ Designar un equipo' }));
  expect(screen.getByLabelText('Juez de línea, equipo 1')).toHaveValue('2');
  expect(screen.queryByLabelText('Juez de línea 3')).toBeNull();
  // Queda sólo el del equipo, no el de elegir una persona.
  expect(screen.getAllByLabelText('Cronometrista')).toEqual([screen.getByLabelText('Cronometrista, equipo 1')]);
  const elegirEquipo = screen.getByLabelText('Equipo 1 que arbitra');
  expect(within(elegirEquipo).getAllByRole('option').map((o) => o.textContent)).toEqual(['Elegí el equipo', 'Lobos']);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Elegí el equipo');
  fireEvent.change(elegirEquipo, { target: { value: 'Lobos' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(llamadas).toEqual([{ partidos: ['p1'], puestos: [], equipos: [{ equipo: 'Lobos', puestos: regla[0].puestos }] }]);
});
