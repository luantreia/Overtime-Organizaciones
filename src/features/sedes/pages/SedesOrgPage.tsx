import { useEffect, useMemo, useState } from 'react';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { BTN_PRI, BTN_SEC, CAMPO } from '../../jornadas/estilos';
import FormularioSede, { tieneUbicacion, type DatosSede } from '../../../shared/features/sedes/FormularioSede';
import BuscadorDestino from '../../../shared/features/sedes/BuscadorDestino';
import {
  SedeService,
  USOS_SEDE,
  ETIQUETA_USO,
  idDe,
  nombreDe,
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
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const excluir = useMemo(() => [...filas, { tipo: 'organizacion' as const, id: orgId }], [filas, orgId]);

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
    <div className="space-y-3">
      {filas.length === 0 && <p className="text-sm text-slate-500">Todavía no la compartís con nadie.</p>}
      <ul className="space-y-2">
        {filas.map((f, i) => (
          <li key={`${f.tipo}-${f.id}`} className="rounded-lg border border-slate-200 p-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold text-slate-800">
                {f.nombre} <span className="text-xs font-normal text-slate-500">· {f.tipo === 'equipo' ? 'Equipo' : 'Organización'}</span>
              </p>
              <button type="button" onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))} aria-label={`Quitar a ${f.nombre}`} className="min-h-11 px-2 text-sm font-semibold text-rose-700 hover:underline">
                Quitar
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {USOS_SEDE.map((u) => (
                <label key={u} className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium focus-within:ring-2 focus-within:ring-brand-500 ${f.usos.includes(u) ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600'}`}>
                  <input type="checkbox" className="sr-only" checked={f.usos.includes(u)} onChange={() => alternarUso(i, u)} />
                  {ETIQUETA_USO[u]}
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <BuscadorDestino
        excluir={excluir}
        // Por defecto: a un equipo se le presta para jugar de local; a una organización, para jornadas.
        onElegir={(d) => setFilas((fs) => [...fs, { ...d, usos: d.tipo === 'equipo' ? ['local'] : ['jornadas'] }])}
      />

      {error && <p className="text-sm text-red-700">{error}</p>}
      <button type="button" onClick={guardar} disabled={guardando} className={BTN_PRI}>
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
  const [abierta, setAbierta] = useState<{ modo: 'editar' | 'compartir' | 'crear' | 'reclamar'; sede?: Sede } | null>(null);
  const [q, setQ] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [pedidas, setPedidas] = useState<string[]>([]);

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
      setPedidas((ps) => [...ps, s.id]);
      setAviso(`Pediste ser dueño de "${s.nombre}". Te avisamos cuando la aprueben.`);
    } catch (e: any) {
      setAviso(e?.message ?? 'No se pudo enviar el reclamo');
    }
  };

  const crear = async (datos: DatosSede) => {
    await SedeService.crear({ ...datos, organizacion: orgId });
    setAviso(`Creaste la sede "${datos.nombre}".`);
    setAbierta(null);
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
    <section className="-my-3 space-y-3 sm:-my-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="min-w-0 text-xl font-semibold text-slate-900 sm:text-2xl">Sedes</h1>
        <div className="flex shrink-0 gap-2">
          <button type="button" className={BTN_SEC} onClick={() => { setAviso(null); setQ(''); setAbierta({ modo: 'reclamar' }); }}>Reclamar</button>
          <button type="button" className={BTN_PRI} onClick={() => setAbierta({ modo: 'crear' })}>Crear sede</button>
        </div>
      </header>

      {aviso && !abierta && <p role="status" className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-900">{aviso}</p>}

      {propias.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600">Todavía no tenés sedes. Creá una o, si ya figura en Overtime, reclamala.</p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {propias.map((s) => (
            <li key={s.id} className="flex items-center gap-1 py-1 pl-4 pr-1">
              <div className="min-w-0 flex-1 py-1">
                <h2 className="break-words text-sm font-semibold text-slate-900">{s.nombre}</h2>
                <p className="break-words text-xs text-slate-600">{[s.direccion, s.canchas?.length ? s.canchas.join(', ') : '', s.compartidaCon?.length ? `Compartida con ${s.compartidaCon.length}` : ''].filter(Boolean).join(' · ')}</p>
                {!tieneUbicacion(s) && <p className="text-xs font-medium text-amber-800">Falta marcarla en el mapa</p>}
              </div>
              <button type="button" aria-label={`Compartir ${s.nombre}`} onClick={() => setAbierta({ modo: 'compartir', sede: s })} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-brand-700 hover:underline">Compartir</button>
              <button type="button" aria-label={`Editar ${s.nombre}`} onClick={() => setAbierta({ modo: 'editar', sede: s })} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-brand-700 hover:underline">Editar</button>
            </li>
          ))}
        </ul>
      )}

      {abierta && (
        <ModalBase
          isOpen onClose={() => setAbierta(null)} size="md" bodyClassName="p-4 sm:p-5"
          title={{ crear: 'Crear una sede', reclamar: 'Reclamar una sede', editar: abierta.sede?.nombre ?? '', compartir: `Compartir ${abierta.sede?.nombre ?? ''}` }[abierta.modo]}
        >
          {abierta.modo === 'crear' && <FormularioSede textoGuardar="Crear sede" onGuardar={crear} />}
          {abierta.modo === 'editar' && abierta.sede && <FormularioSede inicial={abierta.sede} textoGuardar="Guardar cambios" onGuardar={(d) => editar(abierta.sede!, d)} />}
          {abierta.modo === 'compartir' && abierta.sede && (
            <EditorCompartir
              sede={abierta.sede} orgId={orgId}
              onGuardada={(g) => { setPropias((ps) => ps.map((x) => (x.id === g.id ? g : x))); setAbierta(null); setAviso(`Guardaste con quién compartís "${g.nombre}".`); }}
            />
          )}
          {abierta.modo === 'reclamar' && (
            <>
              <label className="block text-sm font-medium text-slate-700">
                Si tu club ya figura como sede, pedí ser su dueño
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre de la sede" className={`${CAMPO} mt-1 w-full`} />
              </label>
              {aviso && <p role="status" className="mt-3 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-900">{aviso}</p>}
              {q.trim().length >= 2 && !reclamables.length && <p className="mt-3 text-sm text-slate-600">No hay ninguna con ese nombre.</p>}
              <ul className="mt-2 divide-y divide-slate-100">
                {reclamables.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-900">{s.nombre}</span>
                      {s.direccion && <span className="block truncate text-xs text-slate-600">{s.direccion}</span>}
                    </span>
                    <button type="button" aria-label={`Reclamar ${s.nombre}`} disabled={pedidas.includes(s.id)} onClick={() => void reclamar(s)} className={`${BTN_SEC} shrink-0`}>{pedidas.includes(s.id) ? 'Pedida' : 'Reclamar'}</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </ModalBase>
      )}
    </section>
  );
};

export default SedesOrgPage;
