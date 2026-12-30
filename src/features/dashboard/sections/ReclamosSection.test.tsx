import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReclamosSection from './ReclamosSection';
import { ToastProvider } from '../../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../../shared/utils/authFetch';

jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

it('muestra lo que dijo cada equipo y corrige el resultado', async () => {
  let abiertos: any[] = [{
    partido: 'p1', fecha: '2027-03-06', competencia: { _id: 'c', nombre: 'Liga' }, local: { nombre: 'Osos', marcador: 3 }, visitante: { nombre: 'Marvin', marcador: 1 },
    respuestas: [{ lado: 'local', estado: 'confirmado', motivo: '' }, { lado: 'visitante', estado: 'reclamado', motivo: 'Fue 3 a 2' }],
  }];
  const enviado = jest.fn();
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op?.method !== 'POST') return abiertos;
    enviado(url, op.body);
    abiertos = [];
    return { ok: true };
  });
  render(<ToastProvider><ReclamosSection organizacionId="o1" /></ToastProvider>);
  expect(await screen.findByText(/Fue 3 a 2/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Corregir resultado' }));
  expect(screen.getByRole('button', { name: 'Guardar corrección' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Marvin'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar corrección' }));
  await waitFor(() => expect(screen.queryByText('Un resultado reclamado')).toBeNull());
  expect(enviado).toHaveBeenCalledWith('/confirmaciones-resultado/p1/resolucion', { accion: 'corregido', marcadorLocal: 3, marcadorVisitante: 2 });
});
