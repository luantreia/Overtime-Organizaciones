import { useEffect, useMemo, useState } from 'react';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import FormularioSede, { tieneUbicacion, type DatosSede } from '../../../shared/features/sedes/FormularioSede';
import {
  SedeService,
  USOS_SEDE,
  ETIQUETA_USO,
  idDe,
  nombreDe,
  listarEquipos,
  listarOrganizaciones,
  type Sede,
  type UsoSede,
} from '../services/sedeService';

/**
 * Sedes de la organización:
 * - las propias, con sus datos y su punto en el mapa, con quién se comparten y para qué (ej. el club presta la cancha a su equipo
 *   para jugar de local y a la liga para jornadas y eventos);
 * - reclamar una sede existente (la aprueban sus admins actuales, o Overtime si no tiene);
 * - crear una sede nueva a nombre de la organización.
 */

type Fila = { tipo: 'equipo' | 'organizacion'; id: string; nombre: string; usos: UsoSede[] };
const aFilas = (s: Sede): Fila[] =>
  (s.compartidaCon ?? []).map((c) => ({
    tipo: c.tipo,
    id: idDe(c.tipo === 'equipo' ? c.equipo : c.organizacion),
    nombre: nombreDe(c.tipo === 'equipo' ? c.equipo : c.organizacion) || '(sin nombre)',
    usos: c.usos,
  }));

const EditorCompartir = ({ sede, orgId, onGuardada }: { sede: Sede; orgId: string; onGuardada: (s: Sede) => void }) => {
  const [filas, setFilas] = useState<Fila[]>(() => aFilas(sede));
  const [opciones, setOpciones] = useState<{ tipo: 'equipo' | 'organizacion'; id: string; nombre: string }[]>([]);
  const [q, setQ] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([listarEquipos().catch(() => []), listarOrganizaciones().catch(() => [])]).then(([eqs, orgs]) =>
      setOpciones([
        ...eqs.map((e) => ({ tipo: 'equipo' as const, id: e._id, nombre: e.nombre })),
        ...orgs.filter((o) => o._id !== orgId).map((o) => ({ tipo: 'organizacion' as const, id: o._id, nombre: o.nombre })),
      ])
    );
  }, [orgId]);

  const sugerencias = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const ya = new Set(filas.map((f) => `${f.tipo}:${f.id}`));
    return opciones.filter((o) => o.nombre.toLowerCase().includes(t) && !ya.has(`${o.tipo}:${o.id}`)).slice(0, 8);
  }, [q, opciones, filas]);

  const alternarUso = (i: number, uso: UsoSede) =>
    setFilas((fs) => fs.map((f, j) => (j !== i ? f : { ...f, usos: f.usos.includes(uso) ? f.usos.filter((u) => u !== uso) : [...f.usos, uso] })));

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      const s = await SedeService.compartir(
        sede.id,
        filas.filter((f) => f.usos.length > 0).map((f) => ({ tipo: f.tipo, [f.tipo]: f.id, usos: f.usos }))
      );
      onGuardada(s);
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo guardar');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Compartida con</p>
      {filas.length === 0 && <p className="text-sm text-slate-500">Todavía no la compartís con nadie.</p>}
      <ul className="space-y-2">
        {filas.map((f, i) => (
          <li key={`${f.tipo}-${f.id}`} className="rounded-lg border border-slate-200 p-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold text-slate-800">
                {f.nombre} <span className="text-xs font-normal text-slate-500">· {f.tipo === 'equipo' ? 'Equipo' : 'Organización'}</span>
              </p>
              <button type="button" onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))} className="text-xs font-semibold text-red-700 hover:underline">
                Quitar
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {USOS_SEDE.map((u) => (
                <label key={u} className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium ${f.usos.includes(u) ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600'}`}>
                  <input type="checkbox" className="sr-only" checked={f.usos.includes(u)} onChange={() => alternarUso(i, u)} />
                  {ETIQUETA_USO[u]}
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <div className="relative">
        <label className="block text-xs font-medium text-slate-600">
          Agregar equipo u organización
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscá por nombre…"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        {sugerencias.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
            {sugerencias.map((o) => (
              <li key={`${o.tipo}-${o.id}`}>
                <button
                  type="button"
                  onClick={() => {
                    // Por defecto: a un equipo se le presta para jugar de local; a una organización, para jornadas.
                    setFilas((fs) => [...fs, { ...o, usos: o.tipo === 'equipo' ? ['local'] : ['jornadas'] }]);
                    setQ('');
                  }}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <span className="truncate">{o.nombre}</span>
                  <span className="text-xs text-slate-500">{o.tipo === 'equipo' ? 'Equipo' : 'Organización'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}
      <button type="button" onClick={guardar} disabled={guardando} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
        {guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </div>
  );
};

const SedesOrgPage = () => {
  const { organizacionSeleccionada } = useOrganizacion();
  const orgId = organizacionSeleccionada?.id ?? '';
  const [propias, setPropias] = useState<Sede[]>([]);
  const [todas, setTodas] = useState<Sede[]>([]);
  const [abierta, setAbierta] = useState<{ id: string; modo: 'editar' | 'compartir' } | null>(null);
  const [q, setQ] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [creadas, setCreadas] = useState(0);

  const cargar = async () => {
    if (!orgId) return;
    const [p, t] = await Promise.all([SedeService.getByOrganizacion(orgId), SedeService.getAll().catch(() => [])]);
    setPropias(p);
    setTodas(t);
  };
  useEffect(() => {
    void cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  if (!organizacionSeleccionada) return <SinOrganizacion />;

  const reclamables = q.trim().length >= 2
    ? todas.filter((s) => idDe(s.organizacion) !== orgId && s.nombre.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8)
    : [];

  const reclamar = async (s: Sede) => {
    setAviso(null);
    try {
      await SedeService.reclamar(s.id, { organizacionId: orgId });
      setAviso(`Pediste ser dueño de "${s.nombre}". Te avisamos cuando la aprueben.`);
    } catch (e: any) {
      setAviso(e?.message ?? 'No se pudo enviar el reclamo');
    }
  };

  const crear = async (datos: DatosSede) => {
    await SedeService.crear({ ...datos, organizacion: orgId });
    setAviso(`Creaste la sede "${datos.nombre}".`);
    setCreadas((n) => n + 1);
    // La sede ya se guardó: si falla la recarga, no se muestra como error de creación.
    await cargar().catch(() => undefined);
  };

  const editar = async (s: Sede, datos: DatosSede) => {
    await SedeService.actualizar(s.id, datos);
    setPropias((ps) => ps.map((x) => (x.id === s.id ? { ...x, ...datos } : x)));
    setAbierta(null);
    setAviso(`Guardaste los cambios de "${datos.nombre}".`);
  };

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Sedes</h1>
        <p className="text-sm text-slate-500">Las canchas de {organizacionSeleccionada.nombre}, y con quién las compartís.</p>
      </header>

      {aviso && <p role="status" className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-900">{aviso}</p>}

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Sedes de la organización</h2>
        {propias.length === 0 && <p className="text-sm text-slate-500">Todavía no tenés sedes. Reclamá una existente o creá una nueva.</p>}
        {propias.map((s) => (
          <article key={s.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-semibold text-slate-900">{s.nombre}</h3>
                {s.direccion && <p className="text-sm text-slate-500">{s.direccion}</p>}
                {!tieneUbicacion(s) && <p className="mt-1 text-xs font-medium text-amber-800">Falta marcarla en el mapa</p>}
                <p className="mt-1 text-xs text-slate-500">
                  {(s.compartidaCon?.length ?? 0) === 0 ? 'Sin compartir' : `Compartida con ${s.compartidaCon!.length}`}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                {(['editar', 'compartir'] as const).map((modo) => {
                  const activo = abierta?.id === s.id && abierta.modo === modo;
                  return (
                    <button
                      key={modo}
                      type="button"
                      onClick={() => setAbierta(activo ? null : { id: s.id, modo })}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      aria-expanded={activo}
                    >
                      {activo ? 'Cerrar' : modo === 'editar' ? 'Editar' : 'Compartir'}
                    </button>
                  );
                })}
              </div>
            </div>
            {abierta?.id === s.id && abierta.modo === 'editar' && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <FormularioSede inicial={s} textoGuardar="Guardar cambios" onGuardar={(d) => editar(s, d)} onCancelar={() => setAbierta(null)} />
              </div>
            )}
            {abierta?.id === s.id && abierta.modo === 'compartir' && (
              <EditorCompartir
                sede={s}
                orgId={orgId}
                onGuardada={(g) => {
                  setPropias((ps) => ps.map((x) => (x.id === g.id ? g : x)));
                  setAbierta(null);
                }}
              />
            )}
          </article>
        ))}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-900">Reclamar una sede</h2>
          <p className="mb-2 text-sm text-slate-500">Si tu club ya figura como sede, pedí ser su dueño.</p>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscá la sede por nombre…" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <ul className="mt-2 divide-y divide-slate-100">
            {reclamables.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800">{s.nombre}</span>
                  {s.direccion && <span className="block truncate text-xs text-slate-500">{s.direccion}</span>}
                </span>
                <button type="button" onClick={() => reclamar(s)} className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800">
                  Reclamar
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-slate-900">Crear una sede</h2>
          <div className="mt-2">
            <FormularioSede key={`${orgId}-${creadas}`} textoGuardar="Crear sede" onGuardar={crear} />
          </div>
        </div>
      </div>
    </section>
  );
};

export default SedesOrgPage;
