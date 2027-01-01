import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CompetenciaDetallePage from './CompetenciaDetallePage';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const mockOrgs = [{ id: 'o1', permisos: { esAdmin: true, creaCompetencias: false, gestiona: () => true } }];
jest.mock('../../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizaciones: mockOrgs }) }));
jest.mock('../../../app/providers/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
const mockToast = jest.fn();
jest.mock('../../../shared/components/Toast/ToastProvider', () => ({ useToast: () => ({ addToast: mockToast }) }));
jest.mock('../sections/CompetenciaRankedSection', () => () => <p>Mesa de LoD</p>);
jest.mock('../tabs/EstructuraTab', () => () => <p>Fases de la liga</p>);

const abrir = (detalle: object, tab = '') => {
  (authFetch as jest.Mock).mockImplementation((_url: string, op?: { method?: string }) => (op?.method
    ? Promise.reject(new Error('No se puede borrar esta competencia: tiene partidos.'))
    : Promise.resolve({ _id: 'c', nombre: 'Copa', modalidad: 'Foam', categoria: 'Libre', organizacion: { _id: 'o1' }, administradores: [], temporadas: [], ...detalle })));
  render(
    <MemoryRouter initialEntries={[`/competencias/c${tab}`]}>
      <Routes><Route path="/competencias/:id" element={<CompetenciaDetallePage />} /></Routes>
    </MemoryRouter>,
  );
};
const pestanas = () => screen.getAllByRole('tab').map((t) => t.textContent);

it('una LoD abre en Ranked y no muestra Fases', async () => {
  abrir({ rankedEnabled: true });
  expect(await screen.findByText('Mesa de LoD')).toBeInTheDocument();
  expect(pestanas()).toEqual(['Ranked', 'Partidos', 'Videos', 'General']);
});

it('si una con ranking tiene fases cargadas, se siguen viendo', async () => {
  abrir({ rankedEnabled: true, temporadas: [{ _id: 't', nombre: '2026', participaciones: [], fases: [{ _id: 'f', nombre: 'Liga', participaciones: [] }] }] });
  expect(await screen.findByText('Mesa de LoD')).toBeInTheDocument();
  expect(pestanas()).toContain('Fases');
});

it('una liga abre en Fases', async () => {
  abrir({ rankedEnabled: false });
  expect(await screen.findByText('Fases de la liga')).toBeInTheDocument();
  expect(pestanas()).toEqual(['Fases', 'Partidos', 'Videos', 'General']);
});

it('con partidos, modalidad, categoría y ranking quedan fijos, y si no se puede borrar dice por qué', async () => {
  abrir({ rankedEnabled: false, tiene: 'partidos' }, '?tab=general');
  expect(await screen.findByLabelText('Modalidad')).toBeDisabled();
  expect(screen.getByLabelText('Categoría')).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: /Con ranking/ })).toBeDisabled();
  expect(screen.getByText(/Ya tiene partidos/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar competencia' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
  await screen.findByLabelText('Modalidad');
  expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error', message: expect.stringContaining('tiene partidos') }));
});
