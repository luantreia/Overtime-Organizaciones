import { PUESTOS_CUERPO, nombreDeRolPartido } from '../competencias/services/asignacionesPartidoService';
import type { PuestoPedido } from './arbitrosService';

type Props = { valor: PuestoPedido[]; onChange: (v: PuestoPedido[]) => void; /** A quién le toca, para los lectores de pantalla. */ quien: string };

/** Cuánta gente pone un equipo en cada puesto. */
export default function PuestosQuePone({ valor, onChange, quien }: Props) {
  const cambiar = (rol: PuestoPedido['rol'], cantidad: number) =>
    onChange(PUESTOS_CUERPO.map((p) => ({ rol: p.rol, cantidad: p.rol === rol ? cantidad : valor.find((v) => v.rol === p.rol)?.cantidad ?? 0 })).filter((p) => p.cantidad > 0));
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {PUESTOS_CUERPO.map(({ rol, maximo }) => (
        <label key={rol} className="block text-xs font-medium text-slate-600">
          {nombreDeRolPartido(rol)}
          <select
            aria-label={`${nombreDeRolPartido(rol)}, ${quien}`}
            value={valor.find((v) => v.rol === rol)?.cantidad ?? 0}
            onChange={(e) => cambiar(rol, Number(e.target.value))}
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900"
          >
            {Array.from({ length: maximo + 1 }, (_, n) => <option key={n} value={n}>{n || 'No pone'}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}
