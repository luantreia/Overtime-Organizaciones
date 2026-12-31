import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotificacionesOrgPage from './NotificacionesOrgPage';

jest.mock('../components/AvisosSection', () => ({ __esModule: true, default: () => <p>lista de avisos</p> }));
// Como el panel real: al abrir pisa todos los parámetros de la URL.
jest.mock('../../../shared/features/notificaciones/components/NotificacionesPanel', () => ({
  NotificacionesPanel: function Panel() {
    const { useEffect } = jest.requireActual('react');
    const { useSearchParams } = jest.requireActual('react-router-dom');
    const [, setParams] = useSearchParams();
    useEffect(() => setParams({ estado: 'pendiente' }, { replace: true }), [setParams]);
    return <p>lista de solicitudes</p>;
  },
}));

const abrir = (ruta: string) => render(<MemoryRouter initialEntries={[ruta]}><NotificacionesOrgPage /></MemoryRouter>);

it('el enlace a solicitudes las abre y se quedan abiertas', async () => {
  abrir('/notificaciones?ver=solicitudes');
  expect(await screen.findByText('lista de solicitudes')).toBeTruthy();
});

it('se puede ir y volver entre las pestañas', async () => {
  abrir('/notificaciones');
  fireEvent.click(screen.getByRole('tab', { name: 'Solicitudes' }));
  expect(await screen.findByText('lista de solicitudes')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Avisos' }));
  expect(await screen.findByText('lista de avisos')).toBeTruthy();
});
