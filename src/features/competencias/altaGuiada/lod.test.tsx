import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import AltaLigaPage from '../pages/AltaLigaPage';
import AltaLodPage from '../pages/AltaLodPage';
import CompetenciasOrgPage from '../pages/CompetenciasOrgPage';
import { authFetch } from '../../../shared/utils/authFetch';

expect.extend(toHaveNoViolations);
jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const mockOrg = { id: 'o1', nombre: 'Moran', permisos: { creaCompetencias: true, gestiona: () => true, ve: () => true } };
jest.mock('../../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizacionSeleccionada: mockOrg }) }));
const mock = authFetch as jest.Mock;

const comp = (_id: string, modalidad: string, categoria: string, extra = {}) => ({ _id, nombre: _id, modalidad, categoria, organizacion: 'o1', estado: 'en_curso', ...extra });
const moran = { certamen: { _id: 'k', nombre: 'LoD Moran' }, rankedEnabled: true };
const liga = { certamen: { _id: 'z', nombre: 'Liga' } };
let alCrear: jest.Mock;
beforeEach(() => {
  sessionStorage.clear();
  mockOrg.permisos.creaCompetencias = true;
  alCrear = jest.fn().mockResolvedValue({ certamenId: 'k', nombre: 'LoD Moran', categorias: [{ _id: 'n', modalidad: 'Foam', categoria: 'Femenino' }] });
  mock.mockImplementation((url: string, op?: { method?: string; body: unknown }) => {
    if (op?.method) return alCrear(url, op.body);
    if (url === '/competencias') {
      return Promise.resolve([
        comp('fl', 'Foam', 'Libre', moran), comp('cl', 'Cloth', 'Libre', moran),
        comp('LoD sola', 'Foam', 'Libre', { rankedEnabled: true }),
        comp('l1', 'Foam', 'Mixto', { ...liga, rankedEnabled: true }), comp('l2', 'Cloth', 'Mixto', liga),
      ]);
    }
    return Promise.resolve({ items: [], equipos: [] });
  });
});
const abrir = (ruta: string) => render(
  <MemoryRouter initialEntries={[ruta]}>
    <Routes>
      <Route path="/competencias" element={<CompetenciasOrgPage />} />
      <Route path="/competencias/nueva" element={<AltaLigaPage />} />
      <Route path="/competencias/lod" element={<AltaLodPage />} />
    </Routes>
  </MemoryRouter>,
);

it('desde la lista se le suma una modalidad a la LoD', async () => {
  const { container } = abrir('/competencias');
  fireEvent.click(await screen.findByRole('link', { name: 'Sumar modalidad a LoD Moran' }));
  const foam = await screen.findByRole('checkbox', { name: 'Foam Libre' });
  expect(foam).toBeChecked();
  expect(foam).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Sumar' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Foam Femenino' }));
  expect(await axe(container)).toHaveNoViolations();
  fireEvent.click(screen.getByRole('button', { name: 'Sumar' }));
  expect(await screen.findByRole('link', { name: 'Foam Femenino' })).toHaveAttribute('href', '/competencias/n?tab=ranked');
  expect(alCrear).toHaveBeenCalledWith('/certamenes/lod', { certamenId: 'k', categorias: [{ modalidad: 'Foam', categoria: 'Femenino' }] });
});

it('una LoD que va sola también se puede ampliar, y una liga sigue ofreciendo otra edición', async () => {
  abrir('/competencias');
  expect(await screen.findByRole('link', { name: 'Sumar modalidad a LoD sola' })).toHaveAttribute('href', '/competencias/lod?competencia=LoD sola');
  expect(screen.getByRole('link', { name: 'Armar otra edición de Liga' })).toBeInTheDocument();
  // Buscar deja a la vista sólo la categoría con ranking: no por eso es una LoD.
  fireEvent.change(screen.getByLabelText('Buscar competencia'), { target: { value: 'l1' } });
  expect(screen.getByRole('link', { name: 'Armar otra edición de Liga' })).toBeInTheDocument();
});

it('sin permiso para crear no se ofrece', async () => {
  mockOrg.permisos.creaCompetencias = false;
  abrir('/competencias');
  await screen.findByText('LoD Moran');
  expect(screen.queryByRole('link', { name: /Sumar modalidad/ })).toBeNull();
});

it('una LoD nueva se arma sin formato ni equipos; si falla, no se pierde lo elegido', async () => {
  abrir('/competencias/nueva');
  fireEvent.click(await screen.findByRole('button', { name: /^LoD/ }));
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: ' LoD Lanús ' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Cloth Mixto' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Foam Libre' }));
  alCrear.mockRejectedValueOnce(new Error('Ya tenés una con ese nombre.'));
  fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Ya tenés una con ese nombre.');
  expect(screen.getByRole('checkbox', { name: 'Cloth Mixto' })).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
  expect(await screen.findByRole('heading', { name: '¡Listo!' })).toBeInTheDocument();
  expect(alCrear).toHaveBeenLastCalledWith('/certamenes/lod', {
    organizacion: 'o1', nombre: 'LoD Lanús', categorias: [{ modalidad: 'Foam', categoria: 'Libre' }, { modalidad: 'Cloth', categoria: 'Mixto' }],
  });
});

it('sin LoD, la lista invita a crear una; si ya hay, no', async () => {
  const { unmount } = abrir('/competencias');
  await screen.findByText('LoD Moran');
  expect(screen.queryByText('También podés tener tu LoD')).toBeNull();
  unmount();
  mock.mockResolvedValue([comp('l1', 'Foam', 'Mixto', liga)]);
  abrir('/competencias');
  expect(await screen.findByRole('link', { name: 'Crear una LoD' })).toHaveAttribute('href', '/competencias/lod');
});

it('"repetir una que ya tenés" no ofrece las LoD', async () => {
  abrir('/competencias/nueva');
  expect(await screen.findByRole('button', { name: /^Liga/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /LoD Moran|LoD sola/ })).toBeNull();
});
