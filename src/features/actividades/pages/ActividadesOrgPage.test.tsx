import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'jest-axe';
import ActividadesOrgPage from './ActividadesOrgPage';
import ToastProvider from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
let mockCrea = true;
jest.mock('../../../app/providers/OrganizacionContext', () => ({
  useOrganizacion: () => ({ organizacionSeleccionada: { id: 'o1', nombre: 'Asociación', permisos: { creaCompetencias: mockCrea } } }),
}));

const comun = { tipo: 'recreativo', sede: 's1', ubicacion: '', abiertoA: 'cualquiera', descripcion: '', visibilidadPublica: true };
const semanal = { ...comun, _id: 'r1', nombre: 'Viernes', diaSemana: 'viernes', horaInicio: '23:00', horaFin: '00:30', activa: true };
const unica = (_id: string, nombre: string, inicio: string, fin: string) => ({ ...comun, _id, nombre, sede: null, fechaInicio: new Date(inicio).toISOString(), fechaFin: new Date(fin).toISOString() });
let datos: Record<string, object>;
let rechazo: Error | null;
const pedidos = () => (authFetch as jest.Mock).mock.calls.filter(([, o]) => o?.method).map(([url, o]) => [o.method, url, o.body]);

beforeEach(() => {
  mockCrea = true;
  rechazo = null;
  datos = { '/afiliaciones/agenda': { semanales: [], eventos: [], sedes: [] }, '/actividades': [], '/actividades-recurrentes': [], '/sedes': [{ _id: 's1', nombre: 'Club Morán', canchas: ['1'] }] };
  (authFetch as jest.Mock).mockReset().mockImplementation(async (url: string, o?: { method?: string }) => {
    if (o?.method) { if (rechazo) throw rechazo; return {}; }
    return datos[url.split('?')[0]];
  });
});
const montar = () => render(<MemoryRouter><ToastProvider><ActividadesOrgPage /></ToastProvider></MemoryRouter>);
const escribir = (campo: string, value: string) => fireEvent.change(screen.getByLabelText(campo), { target: { value } });
const nueva = async () => {
  await screen.findByText(/Todavía no cargaste/);
  fireEvent.click(screen.getByRole('button', { name: 'Nueva actividad' }));
  await screen.findByRole('option', { name: 'Club Morán' });
};

test('carga una de todas las semanas para su organización', async () => {
  montar();
  await nueva();
  // El título del kit es h3; suelto, axe lo cuenta como primer nivel.
  expect((await axe(screen.getByRole('dialog'), { rules: { 'heading-order': { enabled: false } } })).violations).toEqual([]);
  escribir('Nombre', ' Recreativo ');
  escribir('Día', 'martes');
  escribir('Sede', 's1');
  expect(screen.queryByLabelText(/Cancha/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(pedidos()).toEqual([['POST', '/actividades-recurrentes', {
    ...comun, nombre: 'Recreativo', organizacion: 'o1', diaSemana: 'martes', horaInicio: '20:00', horaFin: '22:00',
  }]]));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('una sola vez: si termina a la madrugada es el día siguiente, y puede durar varios días', async () => {
  montar();
  await nueva();
  fireEvent.click(screen.getByLabelText('Una sola vez'));
  escribir('Nombre', 'Copa');
  escribir('Día', '2027-03-06');
  escribir('Termina', '01:00');
  expect(screen.getByText(/madrugada/)).toBeInTheDocument();
  rechazo = new Error('Revisá las fechas');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  // Si falla, el formulario queda con lo escrito.
  expect(await screen.findByRole('alert')).toHaveTextContent('Revisá las fechas');
  expect(pedidos()[0]).toEqual(['POST', '/actividades', expect.objectContaining({
    fechaInicio: new Date('2027-03-06T20:00').toISOString(), fechaFin: new Date('2027-03-07T01:00').toISOString(),
  })]);
  rechazo = null;
  fireEvent.click(screen.getByLabelText('Dura más de un día'));
  escribir('Último día', '2027-03-08');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(pedidos()[1]?.[2].fechaFin).toBe(new Date('2027-03-08T01:00').toISOString()));
});

test('ordena, pausa, edita sin cambiar las fechas y elimina con confirmación', async () => {
  datos['/actividades-recurrentes'] = [semanal, { ...semanal, _id: 'r2', nombre: 'Lunes', diaSemana: 'lunes', activa: false, visibilidadPublica: false }];
  datos['/actividades'] = [unica('u1', 'Copa', '2099-03-06T10:00', '2099-03-08T18:00'), unica('u2', 'Vieja', '2020-01-01T10:00', '2020-01-01T12:00')];
  const { container } = montar();
  await screen.findByText('Viernes');
  expect((await axe(container)).violations).toEqual([]);
  expect(screen.getAllByRole('button', { name: /^Editar/ }).map((b) => b.getAttribute('aria-label'))).toEqual(['Editar Lunes', 'Editar Viernes', 'Editar Copa', 'Editar Vieja']);
  expect(screen.getByText('Ya pasaron (1)')).toBeInTheDocument();
  expect(screen.getAllByText('Recreativo · Club Morán')).toHaveLength(2);

  fireEvent.click(screen.getByRole('button', { name: 'Pausar Viernes' }));
  await waitFor(() => expect(pedidos()).toEqual([['PUT', '/actividades-recurrentes/r1', { activa: false }]]));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Reanudar Lunes' })).toBeEnabled());

  fireEvent.click(screen.getByRole('button', { name: 'Editar Copa' }));
  expect(screen.getByLabelText('Último día')).toHaveValue('2099-03-08');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(pedidos()[1]).toEqual(['PUT', '/actividades/u1', expect.objectContaining({
    fechaInicio: new Date('2099-03-06T10:00').toISOString(), fechaFin: new Date('2099-03-08T18:00').toISOString(),
  })]));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  fireEvent.click(screen.getByRole('button', { name: 'Eliminar Copa' }));
  const dialogo = await screen.findByRole('dialog');
  expect(pedidos()).toHaveLength(2);
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Eliminar' }));
  await waitFor(() => expect(pedidos()[2]?.slice(0, 2)).toEqual(['DELETE', '/actividades/u1']));
});

test('muestra lo de los afiliados sin poder tocarlo, y no repite lo propio', async () => {
  const lod = { _id: 'm1', nombre: 'LoD Morán', tipo: 'lod', sede: { nombre: 'Club Morán' }, diaSemana: 'sabado', horaInicio: '19:30', horaFin: '21:30', de: 'Club Social Morán' };
  datos['/afiliaciones/agenda'] = { semanales: [lod, { ...lod, _id: 'r1', nombre: 'Propia', de: null }], eventos: [], sedes: [] };
  const { container } = montar();
  const bloque = await screen.findByRole('region', { name: 'De tus afiliados' });
  expect(within(bloque).getByText('Todos los sábados, 19:30 a 21:30')).toBeInTheDocument();
  expect(within(bloque).getByText('De Club Social Morán · LoD · Club Morán')).toBeInTheDocument();
  expect(within(bloque).queryByRole('button')).toBeNull();
  expect(screen.queryByText('Propia')).toBeNull();
  expect((await axe(container)).violations).toEqual([]);
});

test('sin permiso no pide nada', () => {
  mockCrea = false;
  montar();
  expect(screen.getByText(/quien administra Asociación/)).toBeInTheDocument();
  expect((authFetch as jest.Mock).mock.calls.map(([u]) => u)).not.toContain('/actividades?organizacion=o1');
});
