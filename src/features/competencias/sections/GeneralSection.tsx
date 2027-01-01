import type { AdminUser } from '../services';
import { BTN_PRI, BTN_SEC } from '../../jornadas/estilos';

type Props = {
  nombre: string;
  setNombre: (v: string) => void;
  modalidad: 'Foam' | 'Cloth' | '';
  setModalidad: (v: 'Foam' | 'Cloth' | '') => void;
  categoria: 'Masculino' | 'Femenino' | 'Mixto' | 'Libre' | '';
  setCategoria: (v: 'Masculino' | 'Femenino' | 'Mixto' | 'Libre' | '') => void;
  tipo: 'liga' | 'torneo' | 'otro' | '';
  setTipo: (v: 'liga' | 'torneo' | 'otro' | '') => void;
  fechaInicio: string;
  setFechaInicio: (v: string) => void;
  fechaFin: string;
  setFechaFin: (v: string) => void;
  descripcion: string;
  setDescripcion: (v: string) => void;
  rankedEnabled: boolean;
  setRankedEnabled: (v: boolean) => void;
  duracionTiempoMinutos: string;
  setDuracionTiempoMinutos: (v: string) => void;
  /** Qué tiene cargado ('partidos'…): modalidad, categoría y ranking quedan fijos. */
  tiene: string | null;
  esAdmin: boolean;
  /** Sumar gente a la competencia y eliminarla. */
  esAdminOrganizacion: boolean;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
  adminEmail: string;
  setAdminEmail: (v: string) => void;
  admins: AdminUser[];
  onAgregarAdmin: (e: React.FormEvent) => void;
  onQuitarAdmin: (id: string) => void;
};

export default function GeneralSection(props: Props) {
  const {
    nombre, setNombre,
    modalidad, setModalidad,
    categoria, setCategoria,
    tipo, setTipo,
    fechaInicio, setFechaInicio,
    fechaFin, setFechaFin,
    descripcion, setDescripcion,
    rankedEnabled, setRankedEnabled,
    duracionTiempoMinutos, setDuracionTiempoMinutos,
    tiene, esAdmin, esAdminOrganizacion, saving, onSubmit,
    adminEmail, setAdminEmail,
    admins, onAgregarAdmin, onQuitarAdmin,
  } = props;

  return (
    <section>
      <div>
        <h2 className="sr-only">Datos de la competencia</h2>
        <form className="grid grid-cols-2 gap-3 md:grid-cols-3" onSubmit={onSubmit}>
          <div className="col-span-2 md:col-span-3">
            <label htmlFor="generalsection-nombre" className="mb-1 block text-sm font-medium text-slate-700">Nombre</label>
            <input id="generalsection-nombre" className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" value={nombre} onChange={(e)=>setNombre(e.target.value)} />
          </div>
          <div>
            <label htmlFor="generalsection-modalidad" className="mb-1 block text-sm font-medium text-slate-700">Modalidad</label>
            <select id="generalsection-modalidad" disabled={Boolean(tiene)} aria-describedby={tiene ? 'generalsection-fijos' : undefined} className="disabled:bg-slate-100 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" value={modalidad} onChange={(e)=>setModalidad(e.target.value as any)}>
              <option value="">—</option>
              <option value="Foam">Foam</option>
              <option value="Cloth">Cloth</option>
            </select>
          </div>
          <div>
            <label htmlFor="generalsection-categoria" className="mb-1 block text-sm font-medium text-slate-700">Categoría</label>
            <select id="generalsection-categoria" disabled={Boolean(tiene)} aria-describedby={tiene ? 'generalsection-fijos' : undefined} className="disabled:bg-slate-100 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" value={categoria} onChange={(e)=>setCategoria(e.target.value as any)}>
              <option value="">—</option>
              <option value="Masculino">Masculino</option>
              <option value="Femenino">Femenino</option>
              <option value="Mixto">Mixto</option>
              <option value="Libre">Libre</option>
            </select>
          </div>
          <div>
            <label htmlFor="generalsection-tipo" className="mb-1 block text-sm font-medium text-slate-700">Tipo</label>
            <select id="generalsection-tipo" className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" value={tipo} onChange={(e)=>setTipo(e.target.value as any)}>
              <option value="">—</option>
              <option value="liga">Liga</option>
              <option value="torneo">Torneo</option>
              <option value="otro">Otro</option>
            </select>
          </div>
          <div>
            <label htmlFor="generalsection-fecha-inicio" className="mb-1 block text-sm font-medium text-slate-700">Empieza</label>
            <input id="generalsection-fecha-inicio" type="date" className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" value={fechaInicio} onChange={(e)=>setFechaInicio(e.target.value)} />
          </div>
          <div>
            <label htmlFor="generalsection-fecha-fin" className="mb-1 block text-sm font-medium text-slate-700">Termina</label>
            <input id="generalsection-fecha-fin" type="date" className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" value={fechaFin} onChange={(e)=>setFechaFin(e.target.value)} />
          </div>
          <div>
            <label htmlFor="generalsection-duracion-tiempo" className="mb-1 block text-sm font-medium text-slate-700">Minutos por tiempo</label>
            <input
              id="generalsection-duracion-tiempo"
              type="number"
              min={1}
              max={120}
              placeholder="20"
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              value={duracionTiempoMinutos}
              onChange={(e) => setDuracionTiempoMinutos(e.target.value)}
              aria-describedby="generalsection-duracion-tiempo-ayuda"
            />
            <p id="generalsection-duracion-tiempo-ayuda" className="mt-1 text-xs text-slate-600">
              Vacío: 20. Cada fase puede tener los suyos.
            </p>
          </div>
          <div className="col-span-2 md:col-span-3">
            <label htmlFor="generalsection-descripcion" className="mb-1 block text-sm font-medium text-slate-700">Descripción</label>
            <textarea id="generalsection-descripcion" className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" rows={2} value={descripcion} onChange={(e)=>setDescripcion(e.target.value)} />
          </div>
            <div className="col-span-2 md:col-span-3">
              <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" disabled={Boolean(tiene)} aria-describedby={tiene ? 'generalsection-fijos' : undefined} className="h-5 w-5 rounded border-slate-300" checked={rankedEnabled} onChange={(e) => setRankedEnabled(e.target.checked)} />
                Con ranking de jugadores (pestaña Ranked)
              </label>
              {tiene ? <p id="generalsection-fijos" className="text-xs text-slate-600">Ya tiene {tiene}: la modalidad, la categoría y el ranking no se pueden cambiar.</p> : null}
            </div>
          <button disabled={!esAdmin || saving} className={`${BTN_PRI} col-span-2 md:col-span-1`} type="submit">{saving ? 'Guardando…' : 'Guardar cambios'}</button>
        </form>
      </div>

      <details className="mt-4 border-t border-slate-200">
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-slate-900">Quiénes la organizan ({admins.length})</summary>
        {esAdminOrganizacion ? (
        <form className="flex gap-2" onSubmit={onAgregarAdmin}>
          <input type="email" aria-label="Email de quien se suma" placeholder="email@ejemplo.com" className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm" value={adminEmail} onChange={(e)=>setAdminEmail(e.target.value)} />
          <button className={BTN_PRI} type="submit">Agregar</button>
        </form>
        ) : null}
        <ul className="mt-2 divide-y divide-slate-200">
          {admins.map(a => (
            <li key={a._id} className="flex items-center justify-between py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-800">{a.nombre ?? a.email ?? a._id}</p>
                <p className="truncate text-xs text-slate-500">{a.email ?? '—'}</p>
              </div>
              {esAdminOrganizacion ? (
                <button type="button" onClick={()=>onQuitarAdmin(a._id)} className={BTN_SEC}>Quitar</button>
              ) : null}
            </li>
          ))}
          {admins.length === 0 ? <li className="py-2 text-xs text-slate-500">Sin administradores</li> : null}
        </ul>
      </details>
    </section>
  );
}
