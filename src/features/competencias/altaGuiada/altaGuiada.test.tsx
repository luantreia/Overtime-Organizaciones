import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import AltaLigaPage from '../pages/AltaLigaPage';
import { authFetch } from '../../../shared/utils/authFetch';
import { armarPedido, borradorVacio, conCantidadDeZonas, conFormato, conLiga, fixturePosible, pasoPermitido } from './reglas';
import type { DatosAlta } from '../services/altaGuiadaService';

expect.extend(toHaveNoViolations);
jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const mockOrg = { id: 'o1', nombre: 'Asociación', permisos: { creaCompetencias: true, gestiona: () => true } };
jest.mock('../../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizacionSeleccionada: mockOrg }) }));
const mock = authFetch as jest.Mock;

const equipo = (n: number, verificado = true) => ({ _id: `e${n}`, nombre: `Equipo ${n}`, verificado });
const datos: DatosAlta = {
  competencia: { _id: 'c1', nombre: 'Liga Foam Mixto' },
  temporadas: ['2026', '2025'],
  anterior: {
    _id: 't26', nombre: '2026', preguntaClasificados: false, clasifican: 0,
    fases: [{ nombre: 'Apertura', tipo: 'liga' }, { nombre: 'Clausura', tipo: 'liga' }],
    equipos: [1, 2, 3, 4, 5].map((n) => ({ equipo: `e${n}`, zona: n < 3 ? 'A' : 'B', cambio: n === 1 ? 'asciende' : null })),
  },
  equipos: [equipo(1), equipo(2), equipo(3), equipo(4), equipo(5, false)],
};

describe('reglas del asistente', () => {
  it('repite la temporada anterior: año siguiente, divisiones y todos los equipos, verificados o no', () => {
    const b = conLiga(borradorVacio(), datos);
    expect(b.temporada.nombre).toBe('2027');
    expect(b.equipos.map((e) => [e.id, e.zona])).toEqual([['e1', 'A'], ['e2', 'A'], ['e3', 'B'], ['e4', 'B'], ['e5', 'B']]);
    expect(fixturePosible(b, datos)).toEqual({ partidos: 4, motivo: null });
  });

  it('al cambiar la cantidad de divisiones nadie queda sin una', () => {
    const b = conLiga(borradorVacio(), datos);
    expect(conCantidadDeZonas(b, datos, 3).equipos.every((e) => ['A', 'B', 'C'].includes(e.zona ?? ''))).toBe(true);
    expect(conCantidadDeZonas(b, datos, 1).equipos.every((e) => e.zona === null)).toBe(true);
    const grupos = conFormato(b, datos, 'grupos_playoff');
    expect(grupos.zonas.map((z) => grupos.equipos.filter((e) => e.zona === z).length)).toEqual([3, 2]);
  });

  it('no deja saltear un paso incompleto desde el link', () => {
    expect(pasoPermitido('revisar', borradorVacio(), null, 'Org')).toBe('que');
    expect(pasoPermitido('revisar', conLiga(borradorVacio(), datos), datos, 'Org')).toBe('cuando');
  });

  it('"todos pasan" manda la cantidad de equipos', () => {
    const b = { ...conFormato(conLiga(borradorVacio(), datos), datos, 'liga_playoff'), clasifican: 'todos' as const };
    expect(armarPedido(b, datos, mockOrg)).toMatchObject({ formato: 'liga_playoff', clasifican: 5, competenciaId: 'c1' });
  });

  it('en eliminación cuenta la llave entera, hasta la final', () => {
    const base = conFormato(conLiga(borradorVacio(), datos), datos, 'eliminacion');
    expect(fixturePosible({ ...base, equipos: base.equipos.slice(0, 4) }, datos).partidos).toBe(3);
    expect(fixturePosible({ ...base, equipos: base.equipos.slice(0, 3) }, datos).partidos).toBe(2);
  });
});

describe('asistente', () => {
  let alCrear: jest.Mock;
  beforeEach(() => {
    sessionStorage.clear();
    alCrear = jest.fn().mockResolvedValue({ competenciaId: 'c1', temporadaId: 't27', inscriptos: 4, invitados: 1, partidos: 0 });
    mock.mockImplementation((url: string, op?: { body: unknown }) => {
      if (url === '/competencias') return Promise.resolve([{ _id: 'c1', nombre: 'Liga Foam Mixto', organizacion: 'o1' }]);
      if (url.startsWith('/equipos')) return Promise.resolve({ items: [...datos.equipos, equipo(9)] });
      if (url === '/afiliaciones?organizacion=o1') return Promise.resolve({ equipos: [{ _id: 'e2', via: null }, { _id: 'e3', via: 'Club' }] });
      if (url === '/competencias/c1/alta-guiada') return Promise.resolve(datos);
      return alCrear(op?.body);
    });
  });
  const abrir = (ruta = '/nueva') => render(
    <MemoryRouter initialEntries={[ruta]}><Routes><Route path="/nueva" element={<AltaLigaPage />} /></Routes></MemoryRouter>,
  );
  const seguir = () => fireEvent.click(screen.getByRole('button', { name: 'Seguir' }));
  const hastaEquipos = async () => {
    expect(await screen.findByRole('heading', { name: '¿Cuándo se juega?' })).toHaveFocus();
    fireEvent.change(screen.getByLabelText('Empieza'), { target: { value: '2027-03-07' } });
    seguir();
    expect(screen.getByRole('button', { name: /Igual que en 2026/ })).toHaveAttribute('aria-pressed', 'true');
    seguir();
  };

  it('abre otra temporada: suma un equipo nuevo, espera su respuesta y crea', async () => {
    const { container } = abrir('/nueva?liga=c1');
    await hastaEquipos();
    expect(await screen.findByRole('checkbox', { name: /Equipo 5 Ya la jugó/ })).toBeChecked();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Equipo 9 Le llega una invitación/ }));
    expect(screen.getByLabelText('División de Equipo 9')).toHaveValue('B');
    expect(await axe(container)).toHaveNoViolations();
    seguir();
    expect(screen.getByText('5 equipos entran directo y 1 equipo con invitación')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /No, más adelante/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    expect(await screen.findByRole('heading', { name: '¡Listo!' })).toBeInTheDocument();
    expect(alCrear).toHaveBeenCalledWith({
      competenciaId: 'c1', copiarDe: 't26', clasifican: 0, generarFixture: false,
      temporada: { nombre: '2027', fechaInicio: '2027-03-07' },
      equipos: [['e1', 'A'], ['e2', 'A'], ['e3', 'B'], ['e4', 'B'], ['e5', 'B'], ['e9', 'B']].map(([e, zona]) => ({ equipo: e, zona })),
    });
    expect(sessionStorage).toHaveLength(0);
  });

  it('si falla al crear lo dice y conserva todo, y recargar no pierde lo cargado', async () => {
    alCrear.mockRejectedValue(new Error('No se guardó nada: probá de nuevo.'));
    const { unmount } = abrir('/nueva?liga=c1');
    await hastaEquipos();
    seguir();
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se guardó nada');
    unmount();
    abrir('/nueva?paso=revisar');
    expect(await screen.findByText(/desde el 7 de marzo de 2027/)).toBeInTheDocument();
  });

  it('arma una liga nueva y dice qué falta en cada paso', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: /Una liga o torneo nuevo/ }));
    expect(screen.getByRole('button', { name: 'Seguir' })).toBeDisabled();
    expect(screen.getByText('Elegí Foam o Cloth.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Foam' }));
    fireEvent.click(within(screen.getByRole('group', { name: '¿Quiénes juegan?' })).getByRole('button', { name: 'Mixto' }));
    expect(screen.getByLabelText('Nombre')).toHaveValue('Liga Foam Mixto Asociación');
    seguir();
    fireEvent.change(screen.getByLabelText('Empieza'), { target: { value: '2027-03-07' } });
    seguir();
    expect(screen.getByText('Elegí cómo se juega.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Liga y playoffs/ }));
    seguir();
    await waitFor(() => expect(screen.getAllByRole('checkbox')).toHaveLength(5));
    // En una liga nueva entra directo el afiliado; el que llega a través de otra organización, no.
    expect(screen.getByRole('checkbox', { name: /Equipo 2 Afiliado · Entra directo/ })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Equipo 3 Le llega una invitación/ })).toBeInTheDocument();
  });
});
