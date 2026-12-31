import { PUESTOS_CUERPO, nombreDeRolPartido } from '../competencias/services/asignacionesPartidoService';
import type { PuestoPedido } from './arbitrosService';
import PuestosQuePone from './PuestosQuePone';

export type ReglaDeArbitraje = { equipos: { puestos: PuestoPedido[] }[]; sortearConFixture: boolean };

/** El ejemplo clásico: uno pone 2 líneas y el cronometrista; el otro, 2 líneas y la mesa. */
const SUGERIDOS: PuestoPedido[][] = [
  [{ rol: 'arbitro_linea', cantidad: 2 }, { rol: 'cronometrista', cantidad: 1 }],
  [{ rol: 'arbitro_linea', cantidad: 2 }, { rol: 'mesa', cantidad: 1 }],
];

/** Por qué la regla no se puede guardar, o null. */
export const errorDeRegla = ({ equipos }: ReglaDeArbitraje): string | null => {
  if (equipos.some((e) => !e.puestos.length)) return 'Elegí al menos un puesto para cada equipo que arbitra, o quitalo.';
  const pasado = PUESTOS_CUERPO.find(({ rol, maximo }) => equipos.flatMap((e) => e.puestos).filter((p) => p.rol === rol).reduce((n, p) => n + p.cantidad, 0) > maximo);
  return pasado ? `Entre todos los equipos piden más de ${pasado.maximo} en el puesto ${nombreDeRolPartido(pasado.rol)}.` : null;
};

export default function ReglaArbitraje({ valor, onChange }: { valor: ReglaDeArbitraje; onChange: (v: ReglaDeArbitraje) => void }) {
  const { equipos } = valor;
  const conEquipos = (nuevos: ReglaDeArbitraje['equipos']) => onChange({ equipos: nuevos, sortearConFixture: nuevos.length > 0 && valor.sortearConFixture });
  const error = errorDeRegla(valor);
  return (
    <section className="mb-6 space-y-3 rounded-2xl border border-slate-200 p-4">
      <h3 className="text-sm font-semibold text-slate-900">Equipos que arbitran</h3>
      <p className="text-sm text-slate-600">Equipos que no juegan ese partido y tienen que poner gente. Qué equipo es sale del sorteo, y en cada partido lo podés cambiar.</p>
      {equipos.map((e, i) => (
        <div key={i} className="rounded-xl bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">Equipo {i + 1} pone</p>
            <button type="button" onClick={() => conEquipos(equipos.filter((_, j) => j !== i))} className="min-h-11 px-2 text-sm font-semibold text-rose-700 hover:underline">Quitar</button>
          </div>
          <PuestosQuePone quien={`equipo ${i + 1}`} valor={e.puestos} onChange={(puestos) => conEquipos(equipos.map((x, j) => (j === i ? { puestos } : x)))} />
        </div>
      ))}
      {equipos.length < 4 && (
        <button type="button" onClick={() => conEquipos([...equipos, { puestos: SUGERIDOS[equipos.length] ?? [] }])} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          + Sumar un equipo que arbitra
        </button>
      )}
      {equipos.length > 0 && (
        <label className="flex min-h-11 items-center gap-3 text-sm text-slate-700">
          <input type="checkbox" className="h-5 w-5 rounded border-slate-300" checked={valor.sortearConFixture} onChange={(e) => onChange({ ...valor, sortearConFixture: e.target.checked })} />
          Sortearlos junto con los partidos, al generar el fixture
        </label>
      )}
      {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
    </section>
  );
}
