import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import { authFetch } from '../../shared/utils/authFetch';
import GestionAnfitriona from './GestionAnfitriona';
import EdicionesRecibidas from './EdicionesRecibidas';
import EdicionRecibidaPage from './pages/EdicionRecibidaPage';

expect.extend(toHaveNoViolations);
jest.mock('../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const mockToast = { addToast: jest.fn() };
jest.mock('../../shared/components/Toast/ToastProvider', () => ({ useToast: () => mockToast }));
const mockOrg = { id: 'cba', nombre: 'Córdoba', permisos: { esAdmin: true } };
jest.mock('../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizacionSeleccionada: mockOrg }) }));
let mockSeccion: any;
jest.mock('../competencias/sections/PartidosSection', () => ({ __esModule: true, default: (p: any) => { mockSeccion = p; return <p>{p.partidos.length} partidos</p>; } }));
const mock = authFetch as jest.Mock;

const edicion = {
  nombre: 'Nacional 2027', fechaInicio: null, abierta: true,
  temporadas: [{ _id: 't1', competencia: 'c1', modalidad: 'Foam', categoria: 'Mixto', abierta: true }, { _id: 't2', competencia: 'c2', modalidad: 'Cloth', categoria: 'Mixto', abierta: false }],
};
const recibida = { ...edicion, _id: 'a1', duenia: { _id: 'arg', nombre: 'Argentina' } };
const enviados: [string, unknown][] = [];
beforeEach(() => { enviados.length = 0; jest.clearAllMocks(); });
const responder = (get: (url: string) => unknown) => mock.mockImplementation((url: string, op?: { method?: string; body?: unknown }) => {
  if (op?.method) { enviados.push([url, op.body]); return Promise.resolve({ estado: 'pendiente' }); }
  return Promise.resolve(get(url));
});

it('la dueña nombra una afiliada para toda la edición', async () => {
  responder(() => ({
    edicion, opciones: enviados.length ? [] : [{ _id: 'cba', nombre: 'Córdoba' }],
    nombradas: enviados.length ? [{ _id: 'a1', estado: 'pendiente', organizacion: { _id: 'cba', nombre: 'Córdoba' } }] : [],
  }));
  render(<MemoryRouter><GestionAnfitriona temporadaId="t1" /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Nombrar anfitriona' }));
  expect(screen.getByText(/con sus 2 categorías/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Nombrar' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Elegí una organización afiliada'), { target: { value: 'cba' } });
  // El título del Overlay del kit es h3 y acá no hay página alrededor.
  expect(await axe(screen.getByRole('dialog'), { rules: { 'heading-order': { enabled: false } } })).toHaveNoViolations();
  fireEvent.click(screen.getByRole('button', { name: 'Nombrar' }));
  expect(await screen.findByRole('button', { name: 'Retirar pedido a Córdoba' })).toBeInTheDocument();
  expect(enviados).toEqual([['/anfitrionas', { temporada: 't1', organizacion: 'cba' }]]);
  fireEvent.click(screen.getByRole('button', { name: 'Listo' }));
  expect(screen.getByRole('button', { name: 'Cambiar' })).toHaveFocus();
});

it('la anfitriona acepta desde Inicio y pasa a organizar los partidos', async () => {
  responder(() => (enviados.length ? { pedidos: [], ediciones: [recibida] } : { pedidos: [recibida], ediciones: [] }));
  const { container } = render(<MemoryRouter><EdicionesRecibidas organizacionId="cba" /></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Les proponen ser anfitriones' })).toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
  fireEvent.click(screen.getByRole('button', { name: 'Aceptar Nacional 2027' }));
  expect(await screen.findByRole('link', { name: /Organizar partidos/ })).toHaveAttribute('href', '/anfitriona/a1');
  expect(enviados).toEqual([['/anfitrionas/a1/respuesta', { acepta: true }]]);
});

it('organiza categoría por categoría, y la terminada queda sólo para ver', async () => {
  responder((url) => (url.startsWith('/anfitrionas') ? { pedidos: [], ediciones: [recibida] } : []));
  const { container } = render(
    <MemoryRouter initialEntries={['/anfitriona/a1']}><Routes><Route path="/anfitriona/:id" element={<EdicionRecibidaPage />} /></Routes></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Nacional 2027' })).toBeInTheDocument();
  expect(mockSeccion).toMatchObject({ anfitriona: true, puedeGestionar: true, selectedTemporadaId: 't1' });
  expect(await axe(container)).toHaveNoViolations();
  fireEvent.click(screen.getByRole('button', { name: 'Cloth Mixto' }));
  await waitFor(() => expect(mockSeccion).toMatchObject({ puedeGestionar: false, selectedTemporadaId: 't2' }));
  expect(screen.getByText(/ya terminó/)).toBeInTheDocument();
});

it('si no recibe esa edición lo dice', async () => {
  responder(() => ({ pedidos: [], ediciones: [] }));
  render(<MemoryRouter initialEntries={['/anfitriona/otra']}><Routes><Route path="/anfitriona/:id" element={<EdicionRecibidaPage />} /></Routes></MemoryRouter>);
  expect(await screen.findByText(/no recibe esta edición/)).toBeInTheDocument();
});
