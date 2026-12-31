import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'jest-axe';
import CanalPage from './CanalPage';
import { ToastProvider } from '../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../shared/utils/authFetch';

const mockOrg = { organizacionSeleccionada: { id: 'o1', nombre: 'Club Morán' } };
jest.mock('../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => mockOrg }));
jest.mock('../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

const datos = (extra = {}) => ({
  canal: { _id: 'o1', slug: 'club-moran', nombre: 'Club Morán', activo: true, destacados: [], fuentesYoutube: [{ channelId: 'UC1', nombre: 'WDBF', vivos: false }] },
  estado: 'faltanVideos', minimo: 5, cantidad: 4, total: 2,
  competencias: [],
  equipos: [{ _id: 'e1', nombre: 'Morán A', seleccion: false, incluido: true, videos: 3 }, { _id: 'e2', nombre: 'Argentina', seleccion: true, incluido: false, videos: 1 }],
  videos: [
    { _id: 'v1', youtubeId: 'aaaaaaaaaaa', titulo: '', enTv: true, listo: true, origen: 'equipo', competencia: { _id: 'c', nombre: 'Liga ajena' }, partido: { _id: 'p', equipoLocal: { nombre: 'Morán A' }, equipoVisitante: { nombre: 'Rival' } } },
    { _id: 'v2', youtubeId: 'bbbbbbbbbbb', titulo: 'Clínica', enTv: true, listo: true, origen: 'cargado', competencia: null, partido: null },
  ],
  ...extra,
});
const llamadas: [string, any][] = [];
beforeEach(() => {
  llamadas.length = 0;
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op) llamadas.push([url, op.body]);
    if (url.includes('/fuentes/UC1/videos')) {
      return op ? { sumados: 1, repetidos: 0 } : { items: [{ youtubeId: 'ccccccccccc', titulo: 'Final', publicado: null, enCanal: false }, { youtubeId: 'bbbbbbbbbbb', titulo: 'Clínica', publicado: null, enCanal: true }], siguiente: null, completo: true };
    }
    return datos();
  });
});
const montar = () => render(<ToastProvider><CanalPage /></ToastProvider>);

it('dice cuánto falta para salir en la TV y deja elegir qué equipos suman', async () => {
  const { container } = montar();
  expect(await screen.findByText(/llegue a 5 videos: falta 1/)).toBeInTheDocument();
  expect(screen.getByText('Morán A vs Rival')).toBeInTheDocument();
  // Lo que entra solo no se saca de a uno.
  expect(screen.queryByRole('button', { name: 'Sacar Morán A vs Rival' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Sacar Clínica' })).toBeInTheDocument();
  expect((await axe(container)).violations).toEqual([]);
  fireEvent.click(screen.getByLabelText(/^Morán A/));
  await waitFor(() => expect(llamadas).toEqual([['/tv/organizaciones/o1', { equiposExcluidos: ['e1', 'e2'] }]]));
  await waitFor(() => expect(screen.getByLabelText(/^Argentina/)).toBeEnabled());
  fireEvent.click(screen.getByLabelText(/^Argentina/));
  await waitFor(() => expect(llamadas[1]).toEqual(['/tv/organizaciones/o1', { equiposExcluidos: [] }]));
});

it('suma los videos elegidos de una cuenta de YouTube', async () => {
  montar();
  fireEvent.click(await screen.findByRole('button', { name: 'Elegir videos' }));
  fireEvent.click(await screen.findByLabelText(/Final/));
  fireEvent.click(screen.getByRole('button', { name: 'Sumar 1' }));
  await waitFor(() => expect(llamadas).toEqual([['/tv/organizaciones/o1/fuentes/UC1/videos', { videos: [{ youtubeId: 'ccccccccccc', titulo: 'Final' }] }]]));
});
