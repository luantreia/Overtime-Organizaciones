import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import MovimientosModal from './MovimientosModal';
import { REGLAS_POR_DEFECTO, efecto, noAlcanzan, resumenReglas } from './reglas';
import { armarPedido, avisoSinDefinir, borradorVacio, conForma, conLiga, recorrido, segunLaTabla } from '../altaGuiada/reglas';
import { avisoDeCierre } from '../utils/avisoDeCierre';
import { authFetch } from '../../../shared/utils/authFetch';
import type { DatosAlta } from '../services/altaGuiadaService';

expect.extend(toHaveNoViolations);
jest.mock('../../../shared/utils/authFetch', () => ({ authFetch: jest.fn() }));
const mockToast = jest.fn();
jest.mock('../../../shared/components/Toast/ToastProvider', () => ({ useToast: () => ({ addToast: mockToast }) }));
const mock = authFetch as jest.Mock;

const reglas = { ...REGLAS_POR_DEFECTO, ascienden: 2 };
const divisiones = [{ nombre: 'A', equipos: 5 }, { nombre: 'B', equipos: 7 }];

describe('reglas', () => {
  it('dice cuántos equipos quedan y cuándo no alcanzan', () => {
    expect(efecto(reglas, divisiones)).toBe('A pasa de 5 a 6 equipos y B de 7 a 6.');
    expect(efecto(reglas, divisiones.map((d) => ({ ...d, equipos: 0 })))).toBe('A pasa a tener 1 equipo más y B, 1 equipo menos.');
    expect(efecto(REGLAS_POR_DEFECTO, divisiones)).toMatch(/misma cantidad/);
    expect(resumenReglas(reglas)).toBe('Baja 1, suben 2 y hay 1 partido de promoción');
    expect(resumenReglas({ ...reglas, descienden: 0, ascienden: 0, promocion: 0 })).toBe('Nadie cambia de división');
    expect(noAlcanzan(reglas, divisiones)).toBeNull();
    expect(noAlcanzan({ ...reglas, descienden: 4 }, divisiones)).toMatch(/^A tiene 5 equipos/);
  });

  it('en el alta, las divisiones mandan los torneos y las reglas; los demás formatos no', () => {
    const org = { id: 'o', nombre: 'O' };
    const b = { ...conForma(borradorVacio(), null, 'divisiones'), torneos: 2 as const, movimientos: reglas };
    expect(armarPedido(b, null, org)).toMatchObject({ formato: 'liga', torneos: 2, movimientos: reglas });
    expect(recorrido(b, null)).toEqual(['2 divisiones', 'Apertura', 'Promoción', 'Clausura', 'Promoción']);
    expect(armarPedido(conForma(b, null, 'juntos'), null, org)).not.toHaveProperty('movimientos');
  });

  it('al repetir, avisa lo que falta definir hasta que se elige a mano', () => {
    const datos = {
      competencia: { _id: 'c' }, temporadas: ['2026'], equipos: ['x', 'y'].map((i) => ({ _id: i, nombre: i })),
      anterior: {
        _id: 't', nombre: '2026', fases: [{ nombre: 'Clausura', tipo: 'liga' }], preguntaClasificados: false, clasifican: 0, tablaAbierta: null,
        equipos: [
          { equipo: 'x', zona: 'A', cambio: null, motivo: 'A definir: falta la promoción', aDefinir: true },
          { equipo: 'y', zona: 'B', cambio: 'desciende', motivo: 'Desciende: 5.º de A' },
        ],
      },
    } as unknown as DatosAlta;
    const b = conLiga(borradorVacio(), datos);
    expect(avisoSinDefinir(b, datos)).toMatch(/^Falta jugar la promoción: x queda/);
    expect(avisoSinDefinir({ ...b, equipos: b.equipos.map((e) => ({ ...e, zona: 'B' })) }, datos)).toBeNull();
    expect(segunLaTabla(b, datos, 'y')?.motivo).toBe('Desciende: 5.º de A');
    const abierta = { ...datos, anterior: { ...datos.anterior!, tablaAbierta: 'Clausura' } };
    expect(avisoSinDefinir(b, abierta)).toMatch(/^Clausura 2026 todavía no terminó/);
  });

  it('al cerrar la tabla cuenta los partidos de promoción', () => {
    expect(avisoDeCierre({ promocion: { partidos: 1, aviso: null } })).toMatchObject({ type: 'success', message: 'Armamos 1 partido de promoción. Falta ponerle día y sede.' });
    expect(avisoDeCierre({ promocion: { partidos: 0, aviso: 'Revisalos.' } })).toMatchObject({ type: 'warning', message: 'Revisalos.' });
  });
});

describe('pantalla de un torneo', () => {
  type Pedido = { url: string; method?: string; body?: any };
  const eq = (equipo: string, de: string | null, a: string | null, cambio: string | null = null, motivo = 'Se mantiene') => ({ equipo, nombre: equipo, de, a, cambio, motivo });
  const equipos = [eq('Hydra', 'A', 'A'), eq('Berserk', 'A', 'B', 'desciende', 'Desciende: 5.º de A'), eq('PCH', 'B', 'A', 'asciende', 'Asciende: 1.º de B'), eq('Zorros', 'B', 'B')];
  const sinZorros = equipos.map((e) => (e.equipo === 'Zorros' ? eq('Zorros', 'B', null, 'baja', 'No sigue') : e));
  const base = (extra = {}, resultado = {}) => ({
    reglas, tablaCerrada: true, partidosPendientes: 0, confirmado: null, proximo: { _id: 'f2', nombre: 'Clausura' },
    resultado: {
      equipos, promocion: [], divisiones: [{ nombre: 'A', habia: 2, quedan: 2 }, { nombre: 'B', habia: 2, quedan: 2 }],
      lugaresSinCubrir: [], empates: [], crucesDistintos: false, ...resultado,
    },
    ...extra,
  });
  let pedidos: Pedido[];
  const responder = (ver: (url: string) => unknown, escribir: (p: Pedido) => unknown = () => ({ proximo: null })) => {
    pedidos = [];
    mock.mockImplementation(async (url: string, op?: Omit<Pedido, 'url'>) => {
      if (!op?.method) return ver(url);
      pedidos.push({ url, ...op });
      return escribir({ url, ...op });
    });
  };
  const abrir = () => {
    const onClose = jest.fn();
    render(<MovimientosModal fase={{ _id: 'f1', nombre: 'Apertura' }} divisiones={divisiones} hayPromocion onClose={onClose} />);
    return onClose;
  };
  const destino = (n: string) => screen.findByLabelText(`A dónde va ${n}`);
  const boton = (name: string) => screen.getByRole('button', { name });
  const cuantos = () => screen.getByRole('list', { name: 'Cuántos quedan' });
  beforeEach(() => mockToast.mockClear());

  it('muestra el motivo de cada uno, deja corregir y anotar una baja, y confirma', async () => {
    responder((url) => (url.endsWith('?bajas=Zorros') ? base({}, { equipos: sinZorros }) : base()));
    const onClose = abrir();
    expect(await destino('Berserk')).toHaveValue('B');
    expect(screen.getByText('↓ Desciende: 5.º de A')).toBeInTheDocument();
    expect(await axe(document.body)).toHaveNoViolations();
    fireEvent.change(await destino('Berserk'), { target: { value: 'A' } });
    expect(cuantos()).toHaveTextContent('A: de 2 a 3B: de 2 a 1');
    fireEvent.change(await destino('Zorros'), { target: { value: 'no-sigue' } });
    await waitFor(() => expect(cuantos()).toHaveTextContent('B: de 2 a 0'));
    await waitFor(() => expect(boton('Confirmar')).toBeEnabled());
    fireEvent.click(boton('Confirmar'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(pedidos).toEqual([expect.objectContaining({
      url: '/fases/f1/movimientos/confirmar', body: { bajas: ['Zorros'], ubicaciones: [{ equipo: 'Berserk', division: 'A' }] },
    })]);
  });

  it('un empate total lo decide la organización: hasta elegir a los dos no se confirma', async () => {
    responder(() => base({}, { empates: [{ division: 'A', equipos: ['Hydra', 'Berserk'] }] }));
    abrir();
    expect(await destino('Hydra')).toHaveValue('');
    expect(boton('Confirmar')).toBeDisabled();
    expect(screen.getByText(/Hydra y Berserk terminaron iguales/)).toBeInTheDocument();
    fireEvent.change(await destino('Hydra'), { target: { value: 'A' } });
    expect(screen.getByText('Falta elegir la división de 1 equipo.')).toBeInTheDocument();
    fireEvent.change(await destino('Berserk'), { target: { value: 'B' } });
    fireEvent.click(boton('Confirmar'));
    await waitFor(() => expect(pedidos[0].body.ubicaciones).toHaveLength(2));
  });

  it('una promoción sin jugar cuenta un lugar en cada división, y no se confirma', async () => {
    const aDefinir = equipos.map((e) => (['Hydra', 'Zorros'].includes(e.equipo) ? { ...e, a: null, cambio: 'a_definir' } : e));
    responder(() => base({}, { equipos: aDefinir, promocion: [{ divisiones: ['A', 'B'], arriba: 'Hydra', abajo: 'Zorros', ganador: null, falta: 'jugar' }] }));
    abrir();
    expect(await destino('Hydra')).toHaveValue('');
    expect(cuantos()).toHaveTextContent('A: sigue con 2B: sigue con 2');
    expect(boton('Confirmar')).toBeDisabled();
  });

  it('con la tabla abierta muestra cómo quedaría, sin confirmar', async () => {
    responder(() => base({ tablaCerrada: false, partidosPendientes: 3 }));
    abrir();
    expect(await screen.findByText(/si la tabla termina como hoy. Faltan 3 partidos/)).toBeInTheDocument();
    expect(boton('Confirmar')).toBeDisabled();
  });

  it('ya confirmado, vuelve con las bajas y las correcciones', async () => {
    const confirmado = { equipos: [['Hydra', 'A'], ['Berserk', 'A'], ['PCH', 'A'], ['Zorros', null]].map(([equipo, a]) => ({ equipo, de: 'A', a, motivo: '' })) };
    responder((url) => base({ confirmado }, url.includes('bajas=') ? { equipos: sinZorros } : {}));
    abrir();
    expect(await destino('Berserk')).toHaveValue('A');
    expect(await destino('Zorros')).toHaveValue('no-sigue');
    fireEvent.click(boton('Confirmar de nuevo'));
    await waitFor(() => expect(pedidos[0].body).toEqual({ bajas: ['Zorros'], ubicaciones: [{ equipo: 'Berserk', division: 'A' }] }));
  });

  it('sin reglas arranca por ellas, y con el torneo empezado dice a quién afecta antes de cambiarlas', async () => {
    let guardadas = false;
    responder(() => (guardadas ? base() : { ...base(), reglas: null, resultado: null }), ({ body }) => {
      if (!body.confirmar) {
        throw Object.assign(new Error('Ya empezó'), { status: 409, details: { codigo: 'CONFIRMAR', afectados: [{ equipo: 'b', nombre: 'Berserk', antes: 'A', despues: 'B' }] } });
      }
      guardadas = true;
      return {};
    });
    abrir();
    const suben = await screen.findByRole('group', { name: '¿Cuántos suben directo?' });
    fireEvent.click(within(suben).getByRole('button', { name: '2' }));
    expect(screen.getByText('A pasa de 5 a 6 equipos y B de 7 a 6.')).toBeInTheDocument();
    fireEvent.click(boton('Guardar reglas'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Berserk: antes A, ahora B');
    // Tocar algo después de la alerta obliga a verla de nuevo.
    fireEvent.click(within(suben).getByRole('button', { name: '1' }));
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(boton('Guardar reglas'));
    await screen.findByRole('alert');
    fireEvent.click(boton('Cambiarlas igual'));
    expect(await destino('Hydra')).toHaveValue('A');
    expect(pedidos.map((p) => p.body.confirmar)).toEqual([false, false, true]);
  });
});
