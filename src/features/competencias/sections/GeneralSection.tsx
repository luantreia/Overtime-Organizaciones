import type { AdminUser } from '../services';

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
  onEliminarCompetenciaRequested: () => void;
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
    esAdmin, esAdminOrganizacion, saving, onSubmit,
    adminEmail, setAdminEmail,
    admins, onAgregarAdmin, onQuitarAdmin,
    onEliminarCompetenciaRequested,
  } = props;

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="text-lg font-semibold text-slate-900">Datos de la competencia</h2>
        <form className="mt-4 grid gap-4 md:grid-cols-3" onSubmit={onSubmit}>
          <div className="md:col-span-3">
            <label htmlFor="generalsection-nombre" className="mb-1 block text-xs font-medium text-slate-600">Nombre</label>
            <input id="generalsection-nombre" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={nombre} onChange={(e)=>setNombre(e.target.value)} />
          </div>
          <div>
            <label htmlFor="generalsection-modalidad" className="mb-1 block text-xs font-medium text-slate-600">Modalidad</label>
            <select id="generalsection-modalidad" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={modalidad} onChange={(e)=>setModalidad(e.target.value as any)}>
              <option value="">—</option>
              <option value="Foam">Foam</option>
              <option value="Cloth">Cloth</option>
            </select>
          </div>
          <div>
            <label htmlFor="generalsection-categoria" className="mb-1 block text-xs font-medium text-slate-600">Categoría</label>
            <select id="generalsection-categoria" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={categoria} onChange={(e)=>setCategoria(e.target.value as any)}>
              <option value="">—</option>
              <option value="Masculino">Masculino</option>
              <option value="Femenino">Femenino</option>
              <option value="Mixto">Mixto</option>
              <option value="Libre">Libre</option>
            </select>
          </div>
          <div>
            <label htmlFor="generalsection-tipo" className="mb-1 block text-xs font-medium text-slate-600">Tipo</label>
            <select id="generalsection-tipo" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={tipo} onChange={(e)=>setTipo(e.target.value as any)}>
              <option value="">—</option>
              <option value="liga">Liga</option>
              <option value="torneo">Torneo</option>
              <option value="otro">Otro</option>
            </select>
          </div>
          <div>
            <label htmlFor="generalsection-fecha-inicio" className="mb-1 block text-xs font-medium text-slate-600">Fecha inicio</label>
            <input id="generalsection-fecha-inicio" type="date" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={fechaInicio} onChange={(e)=>setFechaInicio(e.target.value)} />
          </div>
          <div>
            <label htmlFor="generalsection-fecha-fin" className="mb-1 block text-xs font-medium text-slate-600">Fecha fin</label>
            <input id="generalsection-fecha-fin" type="date" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={fechaFin} onChange={(e)=>setFechaFin(e.target.value)} />
          </div>
          <div>
            <label htmlFor="generalsection-duracion-tiempo" className="mb-1 block text-xs font-medium text-slate-600">Duración de cada tiempo (minutos)</label>
            <input
              id="generalsection-duracion-tiempo"
              type="number"
              min={1}
              max={120}
              placeholder="20"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              value={duracionTiempoMinutos}
              onChange={(e) => setDuracionTiempoMinutos(e.target.value)}
              aria-describedby="generalsection-duracion-tiempo-ayuda"
            />
            <p id="generalsection-duracion-tiempo-ayuda" className="mt-1 text-2xs text-muted">
              El reloj de Overtime-Partido arranca cada tiempo con esto. Vacío = 20. Una fase puede tener la suya.
            </p>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="generalsection-descripcion" className="mb-1 block text-xs font-medium text-slate-600">Descripción</label>
            <textarea id="generalsection-descripcion" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" rows={2} value={descripcion} onChange={(e)=>setDescripcion(e.target.value)} />
          </div>
            <div className="md:col-span-3">
              <label htmlFor="generalsection-ranked-opt-in-por-competencia" className="mb-1 block text-xs font-medium text-slate-600">Ranked (opt-in por competencia)</label>
              <label className="inline-flex items-center gap-2 text-sm">
                <input id="generalsection-ranked-opt-in-por-competencia" type="checkbox" checked={rankedEnabled} onChange={(e)=>setRankedEnabled(e.target.checked)} />
                <span>Habilitar pestaña Ranked y ranking por competencia</span>
              </label>
            </div>
          <div className="md:col-span-3 flex items-center justify-between">
            <button disabled={!esAdmin || saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50" type="submit">
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
            {esAdminOrganizacion ? (
              <button type="button" onClick={onEliminarCompetenciaRequested} className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100">
                Eliminar competencia
              </button>
            ) : null}
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="text-lg font-semibold text-slate-900">Quiénes la organizan</h2>
        {esAdminOrganizacion ? (
        <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={onAgregarAdmin}>
          <input type="email" placeholder="email@ejemplo.com" className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={adminEmail} onChange={(e)=>setAdminEmail(e.target.value)} />
          <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700" type="submit">Agregar</button>
        </form>
        ) : null}
        <ul className="mt-4 divide-y divide-slate-200">
          {admins.map(a => (
            <li key={a._id} className="flex items-center justify-between py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-800">{a.nombre ?? a.email ?? a._id}</p>
                <p className="truncate text-xs text-slate-500">{a.email ?? '—'}</p>
              </div>
              {esAdminOrganizacion ? (
                <button type="button" onClick={()=>onQuitarAdmin(a._id)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Quitar</button>
              ) : null}
            </li>
          ))}
          {admins.length === 0 ? <li className="py-2 text-xs text-slate-500">Sin administradores</li> : null}
        </ul>
      </div>
    </section>
  );
}
