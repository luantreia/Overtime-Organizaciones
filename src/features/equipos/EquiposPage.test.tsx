import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'jest-axe';
import EquiposPage from './EquiposPage';
import { ToastProvider } from '../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../shared/utils/authFetch';

const mockOrg = { organizacionSeleccionada: { id: 'o1', nombre: 'Liga' } };
jest.mock('../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => mockOrg }));
jest.mock('../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

const OSOS = { _id: 'e1', nombre: 'Osos', escudo: '', descripcion: '', jugadores: 1, sinAdmin: true };
let equipos: object[];
let conDuenio: boolean;
const llamadas: [string, string, any][] = [];
beforeEach(() => {
  equipos = [OSOS, { ...OSOS, _id: 'e2', nombre: 'Águilas', jugadores: 3, sinAdmin: false }];
  conDuenio = false;
  llamadas.length = 0;
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op) {
      llamadas.push([op.method, url, op.body]);
      if (url === '/jugador-equipo' && conDuenio) throw Object.assign(new Error('no'), { status: 403 });
      if (url === '/invitaciones-staff') return { token: 'tk' };
      if (url === '/jugadores') return { _id: 'j9', nombre: op.body.nombre };
      return { convocados: 1, aviso: null };
    }
    if (url.startsWith('/gestion-equipos')) return equipos;
    if (url.startsWith('/jugador-equipo/opciones')) return [{ _id: 'j2', nombre: 'Beto' }];
    if (url.startsWith('/jugador-equipo?')) {
      return [
        { _id: 'c1', jugador: { _id: 'j1', nombre: 'Ana' }, rol: 'jugador', desde: '2026-03-01T00:00:00.000Z', vigencia: 'vigente' },
        { _id: 'c2', jugador: { _id: 'j3', nombre: 'Exjugador' }, vigencia: 'vencido' },
      ];
    }
    if (url.startsWith('/entrenamientos/horarios')) return { horarios: [{ _id: 'h1', diaSemana: 'martes', horaInicio: '20:00', horaFin: '22:00', lugar: 'Club', tipo: 'general', hasta: null }] };
    if (url.startsWith('/entrenamientos')) return { entrenamientos: [{ _id: 't1', fecha: '2030-01-08T23:00:00.000Z', duracionMinutos: 120, lugar: 'Club', tipo: 'general', estado: 'programado' }] };
    return [];
  });
});
const montar = (ruta = '/equipos') => render(<MemoryRouter initialEntries={[ruta]}><ToastProvider><EquiposPage /></ToastProvider></MemoryRouter>);

it('lista los equipos y abre el plantel vigente', async () => {
  const { container } = montar();
  fireEvent.click(await screen.findByRole('button', { name: /Osos.*1 jugador.*Sin administrador/ }));
  expect(await screen.findByText('Ana')).toBeInTheDocument();
  expect(screen.getByText('Desde el 1/3/2026')).toBeInTheDocument();
  expect(screen.queryByText('Exjugador')).toBeNull();
  expect((await axe(container)).violations).toEqual([]);
});

it('sin equipos explica cómo se consigue el permiso', async () => {
  equipos = [];
  montar();
  expect(await screen.findByText(/Todavía no administrás ningún equipo/)).toBeInTheDocument();
});

it.each([[false, /ya está en el plantel/], [true, /que acepte/]])('ficha directo, o pide si la ficha tiene dueño (%s)', async (tiene, aviso) => {
  conDuenio = tiene;
  montar('/equipos?equipo=e1');
  fireEvent.click(await screen.findByRole('button', { name: 'Sumar jugador' }));
  fireEvent.change(screen.getByLabelText('Jugador'), { target: { value: 'be' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Beto' }));
  expect(await screen.findByText(aviso)).toBeInTheDocument();
  expect(llamadas.map(([, url]) => url)).toEqual(tiene ? ['/jugador-equipo', '/solicitudes-edicion'] : ['/jugador-equipo']);
});

it('crea la ficha de quien no está y lo suma', async () => {
  montar('/equipos?equipo=e1');
  fireEvent.click(await screen.findByRole('button', { name: 'Sumar jugador' }));
  fireEvent.change(screen.getByLabelText('Jugador'), { target: { value: 'Carla Paz' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Crear «Carla Paz»' }));
  await waitFor(() => expect(llamadas).toHaveLength(2));
  expect(llamadas[0][2]).toMatchObject({ nombre: 'Carla Paz', ghostPlayer: true });
  expect(llamadas[1][2]).toMatchObject({ jugadorId: 'j9', equipoId: 'e1' });
});

it('termina un contrato después de confirmar', async () => {
  montar('/equipos?equipo=e1');
  fireEvent.click(await screen.findByRole('button', { name: 'Terminar contrato de Ana' }));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Terminar' }));
  await waitFor(() => expect(llamadas[0]).toEqual(['PUT', '/jugador-equipo/c1', expect.objectContaining({ estado: 'baja' })]));
});

it('muestra y carga entrenamientos', async () => {
  const { container } = montar('/equipos?equipo=e1');
  fireEvent.click(await screen.findByRole('tab', { name: 'Entrenamientos' }));
  expect(await screen.findByText('Los martes, 20:00 a 22:00')).toBeInTheDocument();
  expect((await axe(container)).violations).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Nuevo entrenamiento' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Crear y avisar' }));
  await waitFor(() => expect(llamadas[0]).toEqual(['POST', '/entrenamientos', expect.objectContaining({ equipo: 'e1', duracionMinutos: 90 })]));
});

it('le pasa el equipo a su administrador sólo si no tiene', async () => {
  const { unmount } = montar('/equipos?equipo=e1');
  fireEvent.click(await screen.findByRole('tab', { name: 'Datos' }));
  fireEvent.click(screen.getByRole('button', { name: 'Crear link' }));
  expect(await screen.findByLabelText('Link de invitación')).toHaveValue('https://dt.overtimedodgeball.com/invitacion/tk');
  unmount();
  montar('/equipos?equipo=e2');
  fireEvent.click(await screen.findByRole('tab', { name: 'Datos' }));
  expect(screen.queryByText(/Pasarle el equipo/)).toBeNull();
});
