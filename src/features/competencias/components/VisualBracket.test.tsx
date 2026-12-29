import { render, screen } from '@testing-library/react';
import { VisualBracket } from './VisualBracket';
import type { Partido } from '../../../types';

beforeAll(() => {
  (global as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

const partido = (id: string, etapa: string, extra: Partial<Partido> = {}) =>
  ({ id, etapa, fecha: '2027-09-05', rival: '', estado: 'programado', posicionBracket: 0, llave: 'ganadores', ronda: 1, ...extra }) as Partido;

it('muestra la final por definir y no ofrece crearla a mano', () => {
  render(
    <VisualBracket
      onAutoCreate={jest.fn()}
      matches={[
        partido('s1', 'semifinal', { estado: 'finalizado', localNombre: 'Osos', visitanteNombre: 'Titanes', marcadorLocal: 3, marcadorVisitante: 1, avanzaGanadorA: { partido: 'f1', slot: 'local' } }),
        partido('s2', 'semifinal', { posicionBracket: 1, localNombre: 'Marvin', visitanteNombre: 'Hokory', avanzaGanadorA: { partido: 'f1', slot: 'visitante' } }),
        partido('f1', 'final', { ronda: 2, localNombre: 'Osos' }),
      ]}
    />,
  );
  expect(screen.getAllByText('Osos')).toHaveLength(2);
  expect(screen.getByText('Por definir')).toBeInTheDocument();
  expect(screen.queryByText('BYE')).not.toBeInTheDocument();
  expect(screen.queryByText(/Crear Final/)).not.toBeInTheDocument();
});
