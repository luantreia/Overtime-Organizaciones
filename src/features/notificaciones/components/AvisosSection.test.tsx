import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AvisosSection from './AvisosSection';
import { useAvisosSinLeer } from '../hooks/useAvisosSinLeer';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const Campana = () => <p>sin leer: {useAvisosSinLeer(true)}</p>;

it('muestra que un equipo no participa y la campana baja al leerlo', async () => {
  const aviso = { _id: 'a1', titulo: 'Pumas no participa', mensaje: 'Se bajó de la Liga', link: '/competencias/c1', leida: false, createdAt: '2027-03-01T12:00:00Z' };
  (authFetch as jest.Mock).mockImplementation(async (_url: string, op?: any) => {
    if (op?.method === 'PATCH') { aviso.leida = true; return {}; }
    return { items: [{ ...aviso }], noLeidas: aviso.leida ? 0 : 1 };
  });
  render(<MemoryRouter><ToastProvider><Campana /><AvisosSection /></ToastProvider></MemoryRouter>);
  expect(await screen.findByText('sin leer: 1')).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: /Pumas no participa/ }));
  expect(await screen.findByText('sin leer: 0')).toBeInTheDocument();
  expect(authFetch).toHaveBeenCalledWith('/notificaciones/a1/leida', { method: 'PATCH' });
  expect(screen.queryByText('Marcar todo como leído')).toBeNull();
});
