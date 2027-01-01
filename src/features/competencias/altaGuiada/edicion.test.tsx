import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import AltaEdicionPage from '../pages/AltaEdicionPage';
import AltaLigaPage from '../pages/AltaLigaPage';
import SelectorCertamen from '../components/SelectorCertamen';
import { authFetch } from '../../../shared/utils/authFetch';
import { alternarCategoria, cambiarCategoria, edicionVacia, elegidas, ofrecidas } from './edicion';
import { alternarEquipo, avisoZonasVacias, conForma, formaDe, type Forma } from './reglas';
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
  expect(screen.getByText('Elegí cuánto dura.')).toBeInTheDocument();
  tocar('Unos meses');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Foam Mixto' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Cloth Mixto' }));
  tocar('Seguir');
  fireEvent.change(screen.getByLabelText('Empieza'), { target: { value: '2027-03-07' } });
  tocar('Seguir');
  expect(screen.getByRole('button', { name: 'Crear las 2' })).toBeDisabled();
  tocar('Elegir Foam Mixto');
  tocar(/Todos contra todos Recomendado/);
  expect(screen.getByRole('list', { name: 'Así queda' })).toHaveTextContent('Todos contra todos→Playoffs (pasan 4)→Campeón');
  tocar('8');
  tocar('Atrás');
  expect(screen.queryByText('Falta elegir cómo se juega')).not.toBeInTheDocument();
  tocar('Crear las 2');
  expect(await screen.findByRole('alert')).toHaveTextContent('Foam Mixto: probá de nuevo.');
  expect(alCrear.mock.calls[0][0]).toMatchObject({
    certamen: { organizacion: 'o1', nombre: 'Copa Buenos Aires', tipo: 'liga' },
    categorias: [{ modalidad: 'Foam', categoria: 'Mixto', formato: 'liga_playoff', clasifican: 8 }, { modalidad: 'Cloth', categoria: 'Mixto', formato: 'liga_playoff', clasifican: 8 }],
  });
  expect(sessionStorage).toHaveLength(1);
});

it('las que no eligieron formato siguen a la primera; la que elige el suyo queda con ése', () => {
  let b = ['Foam Mixto', 'Cloth Mixto', 'Cloth Libre'].reduce((x, c) => alternarCategoria(x, null, c), edicionVacia());
  const elegir = (c: string, forma: Forma) => { b = cambiarCategoria(b, c, conForma(b.categorias[c], null, forma)); };
  const formas = () => elegidas(b).map((c) => formaDe(b.categorias[c]));
  elegir('Foam Mixto', 'juntos');
  elegir('Cloth Mixto', 'grupos');
  expect(formas()).toEqual(['juntos', 'grupos', 'juntos']);
  elegir('Foam Mixto', 'divisiones');
  expect(formas()).toEqual(['divisiones', 'grupos', 'divisiones']);
});

it('cambiar cuántos pasan en la primera no mueve los equipos ya repartidos en la que la sigue', () => {
  let b = ['Foam Mixto', 'Cloth Mixto'].reduce((x, c) => alternarCategoria(x, null, c), edicionVacia());
  b = cambiarCategoria(b, 'Foam Mixto', conForma(b.categorias['Foam Mixto'], null, 'grupos'));
  const conEquipos = ['1', '2', '3', '4'].reduce((x, id) => alternarEquipo(x, null, { _id: id, nombre: id, afiliado: true }), b.categorias['Cloth Mixto']);
  b = cambiarCategoria(b, 'Cloth Mixto', { ...conEquipos, equipos: conEquipos.equipos.map((e) => ({ ...e, zona: Number(e.id) < 3 ? 'A' : 'B' })) });
  b = cambiarCategoria(b, 'Foam Mixto', { ...b.categorias['Foam Mixto'], clasifican: 1 });
  expect(b.categorias['Cloth Mixto'].clasifican).toBe(1);
  expect(b.categorias['Cloth Mixto'].equipos.map((e) => e.zona)).toEqual(['A', 'A', 'B', 'B']);
});

it('avisa qué divisiones o grupos no se van a crear por no tener equipos', () => {
  const nueva = alternarCategoria(edicionVacia(), null, 'Foam Mixto').categorias['Foam Mixto'];
  const sumar = (x: typeof nueva, id: string) => alternarEquipo(x, null, { _id: id, nombre: id, afiliado: true });
  const divisiones = conForma(nueva, null, 'divisiones');
  expect(avisoZonasVacias(divisiones, null)).toBe('Las divisiones se arman con los equipos: si creás sin equipos, no quedan guardadas.');
  expect(avisoZonasVacias(sumar(divisiones, '1'), null)).toBe('División A no tiene equipos: no se va a crear.');
  const grupos = conForma(nueva, null, 'grupos');
  expect(avisoZonasVacias(grupos, null)).toMatch(/^Los grupos se arman con los equipos/);
  expect(avisoZonasVacias(sumar(sumar(grupos, '1'), '2'), null)).toBeNull();
  expect(avisoZonasVacias(conForma(nueva, null, 'juntos'), null)).toBeNull();
});

it('un fin de semana se guarda como torneo y recomienda grupos', () => {
  abrir('/competencias/edicion');
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Copa' } });
  tocar('Un fin de semana');
  expect(JSON.parse(sessionStorage.getItem('overtime_alta_edicion:o1')!)).toMatchObject({ duracion: 'dias', tipo: 'torneo' });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Foam Mixto' }));
  tocar('Seguir');
  fireEvent.change(screen.getByLabelText('Empieza'), { target: { value: '2027-03-07' } });
  tocar('Seguir');
  tocar('Elegir Foam Mixto');
  tocar(/En grupos Recomendado/);
  expect(screen.getByRole('list', { name: 'Así queda' })).toHaveTextContent('2 grupos→Playoffs (pasan 2 de cada uno)→Campeón');
  tocar(/^En divisiones/);
  fireEvent.click(within(screen.getByRole('group', { name: '¿Cuántas divisiones?' })).getByRole('button', { name: '3' }));
  expect(screen.getByRole('list', { name: 'Así queda' })).toHaveTextContent('3 divisiones→Un campeón en cada una');
  tocar('Seguir');
  tocar('Seguir');
  expect(screen.getByText(/^Las divisiones se arman con los equipos/)).toBeInTheDocument();
  tocar('Guardar');
  expect(screen.getByText(/^Las divisiones se arman con los equipos/)).toBeInTheDocument();
  tocar('Cambiar Foam Mixto');
  tocar(/^Todos contra todos/);
  tocar('No, gana el primero');
  tocar('Seguir');
  expect(screen.queryByText(/divisiones/i)).toBeNull();
  tocar('Atrás');
  expect(screen.queryByText('¿Cuántos pasan a los playoffs?')).toBeNull();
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
