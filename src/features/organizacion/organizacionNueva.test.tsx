import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CrearOrganizacionPage from './pages/CrearOrganizacionPage';
import AvisoNueva from './components/AvisoNueva';
import { authFetch } from '../../shared/utils/authFetch';
import { FilasPedidos } from '../../shared/features/afiliaciones/PedidosAfiliacion';

const mockToast = jest.fn();
const mockRecargar = jest.fn();
jest.mock('../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
jest.mock('../../shared/components/Toast/ToastProvider', () => ({ useToast: () => ({ addToast: mockToast }) }));
jest.mock('../../app/providers/OrganizacionContext', () => ({
  ORGANIZACION_STORAGE_KEY: 'overtime_organizacion_actual',
  useOrganizacion: () => ({ recargarOrganizaciones: mockRecargar }),
}));

const servidor = (crear: () => Promise<unknown>) => (authFetch as jest.Mock).mockImplementation(async (ruta: string, o?: { method?: string }) => {
  if (ruta === '/organizaciones' && o?.method === 'POST') return crear();
  if (ruta === '/organizaciones') return [{ _id: 'a', nombre: 'Dodgeball Córdoba' }];
  return { message: 'Te lo mandamos' };
});
const montar = () => render(
  <MemoryRouter initialEntries={['/organizacion/nueva']}>
    <Routes>
      <Route path="/organizacion/nueva" element={<CrearOrganizacionPage />} />
      <Route path="/dashboard" element={<p>Inicio</p>} />
    </Routes>
  </MemoryRouter>,
);
const enviar = (nombre: string) => {
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: nombre } });
  fireEvent.click(screen.getByRole('button', { name: 'Crear organización' }));
};

beforeEach(() => { localStorage.clear(); jest.clearAllMocks(); });

it('la crea, la deja elegida y lleva a Inicio; avisa si ya hay una parecida', async () => {
  servidor(async () => ({ _id: 'nueva' }));
  const { container } = montar();
  await waitFor(() => expect(authFetch).toHaveBeenCalled());
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'cordoba' } });
  expect(await screen.findByText(/Ya existe Dodgeball Córdoba/)).toBeInTheDocument();
  expect((await axe(container)).violations).toEqual([]);
  enviar('Club Sur');
  expect(await screen.findByText('Inicio')).toBeInTheDocument();
  expect(authFetch).toHaveBeenCalledWith('/organizaciones', { method: 'POST', body: { nombre: 'Club Sur', descripcion: undefined } });
  expect(localStorage.getItem('overtime_organizacion_actual')).toBe('nueva');
  expect(mockRecargar).toHaveBeenCalled();
});

it('si falta confirmar el email lo dice y permite pedirlo de nuevo', async () => {
  servidor(async () => { throw Object.assign(new Error('x'), { details: { message: 'Confirmá tu email para crear una organización.', codigo: 'email_sin_verificar' } }); });
  montar();
  enviar('Club Sur');
  expect(await screen.findByRole('alert')).toHaveTextContent('Confirmá tu email');
  fireEvent.click(screen.getByRole('button', { name: 'Mandarme el email de nuevo' }));
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ message: 'Te lo mandamos' })));
});

it('el aviso aparece sólo en las nuevas, y quien avala sabe lo que acepta', () => {
  const org = { id: 'o', nombre: 'Club Sur', permisos: {} as never };
  const { container, rerender } = render(<MemoryRouter><AvisoNueva organizacion={org} /></MemoryRouter>);
  expect(container).toBeEmptyDOMElement();
  rerender(<MemoryRouter><AvisoNueva organizacion={{ ...org, nueva: true }} enlace /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'Afiliarme' })).toHaveAttribute('href', '/organizacion?ver=afiliaciones');
  rerender(<MemoryRouter><AvisoNueva organizacion={{ ...org, nueva: true, oculta: true }} /></MemoryRouter>);
  expect(screen.getByText(/no aparece en los listados/)).toBeInTheDocument();
  const pedido = { _id: 'p', lado: 'organizacion' as const, otro: { _id: 'x', nombre: 'Club Sur', imagen: null, tipo: 'organizacion' as const }, desde: '', vence: '' };
  render(<FilasPedidos pedidos={[{ ...pedido, avala: true }]} onRespondido={() => undefined} />);
  expect(screen.getByText(/pasa a figurar como reconocida/)).toBeInTheDocument();
});
