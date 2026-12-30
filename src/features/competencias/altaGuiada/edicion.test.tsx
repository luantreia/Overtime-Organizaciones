import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import AltaEdicionPage from '../pages/AltaEdicionPage';
import AltaLigaPage from '../pages/AltaLigaPage';
import SelectorCertamen from '../components/SelectorCertamen';
import { authFetch } from '../../../shared/utils/authFetch';
import { ofrecidas } from './edicion';
import type { DatosEdicion } from '../services/altaGuiadaService';

expect.extend(toHaveNoViolations);
jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
jest.mock('../../../shared/components/Toast/ToastProvider', () => ({ useToast: () => ({ addToast: jest.fn() }) }));
const mockOrg = { id: 'o1', nombre: 'Asociación', permisos: { creaCompetencias: true, gestiona: () => true } };
jest.mock('../../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizacionSeleccionada: mockOrg }) }));
const mock = authFetch as jest.Mock;

const equipo = (n: number) => ({ _id: `e${n}`, nombre: `Equipo ${n}`, verificado: true });
const categoria = (id: string, modalidad: string, cat: string, enUltima = true) => ({
  enUltima,
  competencia: { _id: id, nombre: `Nacional ${modalidad} ${cat}`, modalidad, categoria: cat },
  temporadas: ['2026'],
  anterior: {
    _id: `t-${id}`, nombre: '2026', preguntaClasificados: false, clasifican: 0, fases: [{ nombre: 'Liga', tipo: 'liga' }],
    equipos: [1, 2, 3].map((n) => ({ equipo: `e${n}`, zona: null, cambio: null })),
  },
  equipos: [1, 2, 3].map(equipo),
});
const datos = {
  certamen: { _id: 'k1', nombre: 'Torneo Nacional', tipo: 'torneo' },
  categorias: [categoria('fm', 'Foam', 'Masculino'), categoria('cx', 'Cloth', 'Mixto'), categoria('cl', 'Cloth', 'Libre', false)],
  ajenas: [{ modalidad: 'Foam', categoria: 'Femenino' }],
} as unknown as DatosEdicion;

let alCrear: jest.Mock;
beforeEach(() => {
  sessionStorage.clear();
  alCrear = jest.fn().mockResolvedValue({ certamenId: 'k1', categorias: [{ competenciaId: 'fm', temporadaId: 't', nombre: 'Nacional Foam Masculino', inscriptos: 3, invitados: 0, partidos: 3 }] });
  mock.mockImplementation((url: string, op?: { method?: string; body: unknown }) => {
    if (op?.method) return alCrear(op.body);
    if (url === '/competencias') {
      return Promise.resolve(['Masculino', 'Mixto'].map((c) => ({ _id: c, nombre: `Nacional Foam ${c}`, modalidad: 'Foam', categoria: c, organizacion: 'o1', certamen: { _id: 'k1', nombre: 'Torneo Nacional' } })));
    }
    if (url.startsWith('/equipos')) return Promise.resolve({ items: [1, 2, 3, 9].map(equipo) });
    if (url.startsWith('/afiliaciones')) return Promise.resolve({ equipos: [] });
    return Promise.resolve(datos);
  });
});
const abrir = (ruta: string) => render(
  <MemoryRouter initialEntries={[ruta]}>
    <Routes>
      <Route path="/competencias/nueva" element={<AltaLigaPage />} />
      <Route path="/competencias/edicion" element={<AltaEdicionPage />} />
    </Routes>
  </MemoryRouter>,
);
const tocar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

it('ofrece las que maneja y las que faltan, no las que lleva otra persona', () => {
  expect(ofrecidas(datos, true).map((o) => o.clave)).not.toContain('Foam Femenino');
  expect(ofrecidas(datos, false).map((o) => o.clave)).toEqual(['Foam Masculino', 'Cloth Mixto', 'Cloth Libre']);
});

it('repite la edición anterior con todas sus categorías en un solo pedido', async () => {
  const { container } = abrir('/competencias/nueva');
  fireEvent.click(await screen.findByRole('button', { name: /Torneo Nacional 2 categorías/ }));
  expect(await screen.findByRole('checkbox', { name: 'Foam Masculino' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Cloth Libre' })).not.toBeChecked();
  expect(await axe(container)).toHaveNoViolations();
  tocar('Seguir');
  fireEvent.change(screen.getByLabelText('Empieza'), { target: { value: '2027-03-07' } });
  tocar('Seguir');
  expect(screen.getAllByText(/Igual que en 2026 · 3 equipos/)).toHaveLength(2);
  expect(await axe(container)).toHaveNoViolations();

  tocar('Cambiar Cloth Mixto');
  tocar('Seguir');
  fireEvent.click(await screen.findByRole('checkbox', { name: /Equipo 9/ }));
  tocar('Seguir');
  tocar('Guardar');
  expect(screen.getByText(/Igual que en 2026 · 4 equipos/)).toBeInTheDocument();
  tocar('Crear las 2');
  expect(await screen.findByRole('heading', { name: '¡Listo!' })).toBeInTheDocument();
  const pedido = alCrear.mock.calls[0][0];
  expect(pedido).toMatchObject({ certamenId: 'k1', temporada: { nombre: '2027', fechaInicio: '2027-03-07' } });
  expect(pedido.categorias.map((c: any) => [c.competenciaId, c.copiarDe, c.equipos.length])).toEqual([['fm', 't-fm', 3], ['cx', 't-cx', 4]]);
  expect(sessionStorage).toHaveLength(0);
});

it('una nueva: el formato elegido en una categoría sirve para las demás, y si falla no se pierde nada', async () => {
  alCrear.mockRejectedValue(new Error('Foam Mixto: probá de nuevo.'));
  abrir('/competencias/edicion');
  expect(screen.getByText('Ponele un nombre.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Copa Buenos Aires' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Foam Mixto' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Cloth Mixto' }));
  tocar('Seguir');
  fireEvent.change(screen.getByLabelText('Empieza'), { target: { value: '2027-03-07' } });
  tocar('Seguir');
  expect(screen.getByRole('button', { name: 'Crear las 2' })).toBeDisabled();
  tocar('Elegir Foam Mixto');
  tocar(/Liga y playoffs/);
  tocar('Atrás');
  expect(screen.queryByText('Falta elegir cómo se juega')).not.toBeInTheDocument();
  tocar('Crear las 2');
  expect(await screen.findByRole('alert')).toHaveTextContent('Foam Mixto: probá de nuevo.');
  expect(alCrear.mock.calls[0][0]).toMatchObject({
    certamen: { organizacion: 'o1', nombre: 'Copa Buenos Aires', tipo: 'liga' },
    categorias: [{ modalidad: 'Foam', categoria: 'Mixto', formato: 'liga_playoff' }, { modalidad: 'Cloth', categoria: 'Mixto', formato: 'liga_playoff' }],
  });
  expect(sessionStorage).toHaveLength(1);
});

it('una categoría suelta se suma a una competencia que ya existe o a una nueva', async () => {
  const onGuardado = jest.fn().mockResolvedValue(undefined);
  alCrear.mockResolvedValue({ certamen: 'k1' });
  const { container } = render(<SelectorCertamen competenciaId="x" organizacionId="o1" actual={null} onGuardado={onGuardado} />);
  await screen.findByRole('option', { name: 'Torneo Nacional' });
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Pertenece a'), { target: { value: 'k1' } });
  tocar('Guardar');
  await waitFor(() => expect(onGuardado).toHaveBeenCalled());
  expect(alCrear).toHaveBeenLastCalledWith({ certamen: 'k1' });
  fireEvent.change(screen.getByLabelText('Pertenece a'), { target: { value: 'nueva' } });
  fireEvent.change(screen.getByLabelText('Nombre de la nueva'), { target: { value: 'Copa' } });
  expect(await axe(container)).toHaveNoViolations();
  tocar('Guardar');
  await waitFor(() => expect(alCrear).toHaveBeenLastCalledWith({ nombre: 'Copa' }));
});
