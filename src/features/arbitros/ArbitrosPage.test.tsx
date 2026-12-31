import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ArbitrosPage from './ArbitrosPage';
import { errorDeRegla } from './ReglaArbitraje';
import { ToastProvider } from '../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../shared/utils/authFetch';

jest.mock('../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizacionSeleccionada: { id: 'o1', nombre: 'Asociación', permisos: { esAdmin: true } } }) }));
jest.mock('../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

const partido = (id: string, local: string, extra = {}) => ({
  _id: id, fecha: '2027-03-06T18:00:00Z', estado: 'programado', local, visitante: 'Rival', competencia: 'Liga', sede: null, cancha: null, fase: 'f1', personas: [], equipos: [], avisos: [], ...extra,
});
const principal = { rol: 'arbitro', puesto: 'Árbitro principal', nombre: 'Ana' };

it('muestra qué falta cubrir y suma a quien se ofreció', async () => {
  const llamadas: unknown[] = [];
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op) { llamadas.push([url, op.body]); return { ok: true }; }
    return {
      puedeSumar: true, hayMas: false, sinFecha: 2, personas: [{ miembroId: 'm1', usuarioId: 'u1', nombre: 'Ana', roles: ['arbitro'], proximos: 1, dirigidos: 7, enMesa: 0 }],
      postulaciones: [{ miembroId: 'm9', nombre: 'Beto', desde: '2027-01-02T00:00:00Z' }],
      partidos: [partido('p1', 'Osos'), partido('p2', 'Lobos', { personas: [principal] }), partido('p3', 'Pumas', { personas: [principal], equipos: [{ nombre: 'Tigres', pide: 3, anotados: 1, principal: false }] })],
    };
  });
  render(<MemoryRouter><ToastProvider><ArbitrosPage /></ToastProvider></MemoryRouter>);
  expect(await screen.findByText('Osos vs Rival')).toBeInTheDocument();
  expect(screen.getByText('Sin árbitro principal')).toBeInTheDocument();
  expect(screen.getByText('Tigres pone 3: faltan 2')).toBeInTheDocument();
  expect(screen.queryByText('Lobos vs Rival')).toBeNull();
  fireEvent.click(screen.getByLabelText('Sólo los que falta cubrir (2)'));
  expect(screen.getByText('Lobos vs Rival')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sumar' }));
  await waitFor(() => expect(llamadas).toEqual([['/arbitros/organizacion/o1/postulaciones/m9', { acepta: true }]]));
});

it('la regla de arbitraje no deja pedir más gente que lugares', () => {
  const linea = { puestos: [{ rol: 'arbitro_linea' as const, cantidad: 2 }, { rol: 'cronometrista' as const, cantidad: 1 }] };
  expect(errorDeRegla({ equipos: [linea], sortearConFixture: false })).toBeNull();
  expect(errorDeRegla({ equipos: [linea, linea], sortearConFixture: false })).toMatch(/más de 1 en el puesto Cronometrista/);
  expect(errorDeRegla({ equipos: [{ puestos: [] }], sortearConFixture: false })).toMatch(/al menos un puesto/);
});
