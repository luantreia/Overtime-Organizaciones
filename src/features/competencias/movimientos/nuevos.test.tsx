import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { axe, toHaveNoViolations } from 'jest-axe';
import AlertaEquiposNuevos from './AlertaEquiposNuevos';
import { inscribirVarios } from './inscribir';

expect.extend(toHaveNoViolations);

it('separa los que tienen que esperar de los que fallaron, y suma al resto', async () => {
  const sumados: string[] = [];
  const r = await inscribirVarios(['a', 'b', 'c'], async (id) => {
    if (id === 'a') throw Object.assign(new Error('x'), { details: { codigo: 'CONFIRMAR', error: 'Apertura ya empezó.' } });
    if (id === 'b') throw new Error('Sin conexión');
    sumados.push(id);
  });
  expect(r).toEqual({ esperan: ['a'], mensaje: 'Apertura ya empezó.', fallaron: ['b'], error: 'Sin conexión' });
  expect(sumados).toEqual(['c']);
});

it('ofrece esperar o sumarlos igual', async () => {
  const onSumar = jest.fn();
  const onEsperar = jest.fn();
  const { container } = render(<AlertaEquiposNuevos mensaje="Apertura ya empezó." cantidad={2} ocupado={false} onSumar={onSumar} onEsperar={onEsperar} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Esos 2 equipos tendrían que esperar');
  fireEvent.click(screen.getByRole('button', { name: 'Que esperen' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sumarlos ahora igual' }));
  expect([onEsperar.mock.calls.length, onSumar.mock.calls.length]).toEqual([1, 1]);
  expect(await axe(container)).toHaveNoViolations();
});

it('no se rompe si scrollIntoView devuelve una promesa, como en Chrome nuevo', () => {
  const previo = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = jest.fn(() => Promise.resolve()) as unknown as typeof previo;
  const { unmount } = render(<AlertaEquiposNuevos mensaje="x" cantidad={1} ocupado={false} onSumar={jest.fn()} onEsperar={jest.fn()} />);
  expect(unmount).not.toThrow();
  Element.prototype.scrollIntoView = previo;
});
