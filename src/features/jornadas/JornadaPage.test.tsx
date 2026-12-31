import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import JornadaPage from './JornadaPage';
import { ToastProvider } from '../../shared/components/Toast/ToastProvider';
import { authFetch } from '../../shared/utils/authFetch';

jest.mock('../../app/providers/OrganizacionContext', () => ({ useOrganizacion: () => ({ organizacionSeleccionada: { id: 'o1', nombre: 'Asociación', permisos: { esAdmin: true } } }) }));
jest.mock('../../app/providers/AuthContext', () => ({ useAuth: () => ({ token: 't' }) }));
jest.mock('../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));

const partido = (local: string, visitante: string, modalidad: string, extra = {}) => ({
  _id: `${local}-${visitante}`, fecha: '2027-01-01T00:00:00.000Z', estado: 'programado', marcador: [0, 0], local: { _id: local, nombre: local }, visitante: { _id: visitante, nombre: visitante },
  competencia: { _id: modalidad, nombre: `Liga ${modalidad}`, modalidad, categoria: 'Masculino' }, temporada: '2027', fase: { _id: `f${modalidad}`, nombre: 'Regular', conRegla: false },
  etapa: null, numeroFecha: null, grupo: null, cancha: null, sede: null, ubicacion: '', propio: true, motivo: 'sin_fecha', enJornada: null, personas: [], arbitran: [], ...extra,
});
const abrir = (region: HTMLElement, nombre: RegExp) => { fireEvent.click(within(region).getByRole('button', { name: nombre })); return screen.getByRole('dialog'); };
const jornada = {
  _id: 'j1', nombre: 'Jornada de Liga', fechaInicio: new Date('2027-03-06T10:00:00').toISOString(), fechaFin: '2027-03-07T00:00:00Z', minutosPorPartido: 40, revision: 4, sinAvisar: 0, avisadaEn: null,
  lugares: [{ sede: 'L', ubicacion: 'Lamadrid', canchas: ['Cancha 1', 'Cancha 2'] }, { sede: 'M', ubicacion: 'Morán', canchas: [] }],
};

it('suma partidos de dos ligas a dos sedes y guarda hora, sede y cancha', async () => {
  const enviados: any[] = [];
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op) enviados.push([url, op.body]);
    return { jornada, programa: [], porJugar: [partido('Osos', 'Lobos', 'Foam', { motivo: 'no_jugado' }), partido('Pumas', 'Tigres', 'Foam'), partido('Osos', 'Pumas', 'Cloth')], hayMas: false, ocupado: [] };
  });
  render(<MemoryRouter initialEntries={['/jornadas/j1']}><ToastProvider><Routes><Route path="/jornadas/:id" element={<JornadaPage />} /></Routes></ToastProvider></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Sumar 2 de Liga Foam · 2027 · Regular' }));
  const lamadrid = screen.getByRole('region', { name: 'Programa en Lamadrid' });
  expect(within(lamadrid).getByRole('button', { name: /^10:00.*Osos vs Lobos.*Cancha 1/ })).toBeInTheDocument();
  expect(within(lamadrid).getByRole('button', { name: /^10:00.*Pumas vs Tigres.*Cancha 2/ })).toBeInTheDocument();

  // En la otra sede, con tiempo para llegar: Osos y Pumas ya juegan a las 10.
  fireEvent.change(screen.getByLabelText('Sumarlos a'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sumar 1 de Liga Cloth · 2027 · Regular' }));
  const moran = screen.getByRole('region', { name: 'Programa en Morán' });
  expect(within(moran).getByRole('button', { name: /^12:00/ })).toBeInTheDocument();
  expect(within(moran).getByText('Osos y Pumas también juegan en otra sede')).toBeInTheDocument();

  fireEvent.change(within(abrir(moran, /Osos vs Pumas/)).getByLabelText('Horario'), { target: { value: '15:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Listo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(enviados).toHaveLength(1));
  const a = (hora: string) => new Date(`2027-03-06T${hora}:00`).toISOString();
  expect(enviados[0]).toEqual(['/jornadas/j1/programa', { revision: 4, partidos: [
    { partido: 'Osos-Lobos', fecha: a('10:00'), lugar: 0, cancha: 'Cancha 1' },
    { partido: 'Pumas-Tigres', fecha: a('10:00'), lugar: 0, cancha: 'Cancha 2' },
    { partido: 'Osos-Pumas', fecha: a('15:00'), lugar: 1, cancha: null },
  ] }]);
});

it('el día que se juega muestra lo que toca en cada partido y se puede suspender', async () => {
  const enviados: any[] = [];
  const hace = (min: number) => new Date(Date.now() - min * 60000);
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const en = { sede: 'L', cancha: 'Cancha 1', motivo: 'con_fecha' };
  (authFetch as jest.Mock).mockImplementation(async (url: string, op?: any) => {
    if (op) { enviados.push([url, op.body]); return { partidos: 1, equipos: 2, arbitros: 0 }; }
    return {
      jornada: { ...jornada, fechaInicio: hoy.toISOString() }, hayMas: false, ocupado: [], porJugar: [],
      programa: [
        partido('Osos', 'Lobos', 'Foam', { ...en, fecha: hace(300).toISOString(), estado: 'finalizado', marcador: [3, 1] }),
        partido('Pumas', 'Tigres', 'Foam', { ...en, fecha: hace(200).toISOString() }),
        partido('Osos', 'Pumas', 'Cloth', { ...en, fecha: hace(10).toISOString(), estado: 'en_juego' }),
      ],
    };
  });
  render(<MemoryRouter initialEntries={['/jornadas/j1']}><ToastProvider><Routes><Route path="/jornadas/:id" element={<JornadaPage />} /></Routes></ToastProvider></MemoryRouter>);
  expect(await screen.findByText('1 de 3 partidos terminados')).toBeInTheDocument();
  expect(screen.getByText('Osos 3 - 1 Lobos')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Abrir planilla de Osos vs Pumas' })).toHaveAttribute('href', expect.stringContaining('/control?matchId=Osos-Pumas'));
  fireEvent.click(screen.getByRole('button', { name: 'Cargar resultado de Pumas vs Tigres' }));
  expect(within(screen.getByRole('dialog')).getByLabelText('Pumas')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

  fireEvent.click(screen.getByRole('button', { name: 'Suspender la jornada' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Suspender' }));
  await waitFor(() => expect(enviados).toEqual([['/jornadas/j1/suspender', { reanudar: false }]]));
});
