import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { agrupar, esLod, type Grupo } from '../agrupar';
import { TODAS, type Clave } from '../altaGuiada/edicion';
import { Hecho, MarcoAsistente, campo, principal, secundario } from '../altaGuiada/piezas';
import { altaLod, type ResultadoLod } from '../services/altaGuiadaService';
import { listCompetenciasByOrganizacion } from '../services/competenciasService';

export default function AltaLodPage() {
  const { organizacionSeleccionada } = useOrganizacion();
  const [params] = useSearchParams();
  if (!organizacionSeleccionada?.permisos) return <SinOrganizacion />;
  const certamen = params.get('certamen');
  const lodId = certamen ?? params.get('competencia');
  return <Alta key={`${organizacionSeleccionada.id}:${lodId}`} organizacion={organizacionSeleccionada} lodId={lodId} esGrupo={!!certamen} />;
}

/** Una LoD nueva, o sumarle modalidades a una que ya existe. Cada modalidad lleva su propio ranking. */
function Alta({ organizacion, lodId, esGrupo }: {
  organizacion: NonNullable<ReturnType<typeof useOrganizacion>['organizacionSeleccionada']>;
  /** null: una nueva. */
  lodId: string | null; esGrupo: boolean;
}) {
  const [lod, setLod] = useState<Grupo | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [elegidas, setElegidas] = useState<Clave[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<ResultadoLod | null>(null);

  const cargar = useCallback(() => {
    if (!lodId) return;
    setFallo(null);
    listCompetenciasByOrganizacion(organizacion.id).then((todas) => {
      const g = agrupar(todas).find((x) => x.id === lodId && esLod(x));
      if (g) setLod(g);
      else setFallo('No encontramos esa LoD en tu organización.');
    }).catch(() => setFallo('No pudimos traer la LoD.'));
  }, [lodId, organizacion.id]);
  useEffect(() => { cargar(); }, [cargar]);

  if (!organizacion.permisos!.creaCompetencias) {
    return <p className="text-sm text-slate-700">No tenés permiso para armar una LoD en esta organización. Pedíselo a un admin.</p>;
  }

  const existen = new Set((lod?.categorias ?? []).map((c) => `${c.modalidad} ${c.categoria}`));
  const falta = !lodId && !nombre.trim() ? 'Ponele un nombre.' : !elegidas.length ? 'Elegí al menos una modalidad.' : null;

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      const categorias = TODAS.filter((t) => elegidas.includes(t.clave)).map(({ modalidad, categoria }) => ({ modalidad, categoria }));
      setListo(await altaLod({
        categorias,
        ...(!lodId ? { organizacion: organizacion.id, nombre: nombre.trim() } : esGrupo ? { certamenId: lodId } : { competenciaId: lodId }),
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  if (listo) {
    return (
      <MarcoAsistente titulo="¡Listo!" indice={0} total={1} listo vista="listo" error={null}
        pie={<div className="flex justify-end"><Link to="/competencias" className={principal}>Ver mis competencias</Link></div>}>
        <p className="mb-3 text-sm text-slate-700">Ya podés cargar partidos en {listo.nombre}. Cada modalidad tiene su propio ranking.</p>
        <ul className="space-y-2">
          {listo.categorias.map((c) => (
            <Hecho key={c._id}><Link to={`/competencias/${c._id}?tab=ranked`} className="font-semibold text-brand-700 underline">{c.modalidad} {c.categoria}</Link></Hecho>
          ))}
        </ul>
      </MarcoAsistente>
    );
  }

  const cargando = !!lodId && !lod;
  return (
    <MarcoAsistente
      titulo={lodId ? 'Sumar modalidad' : 'Una LoD nueva'}
      subtitulo={lod?.nombre}
      indice={0}
      total={1}
      vista="alta"
      error={error}
      pie={
        <div className="flex items-center gap-2">
          {lodId ? null : <Link to="/competencias/nueva" className={secundario}>Atrás</Link>}
          <p id="lod-falta" aria-live="polite" className="min-w-0 flex-1 text-right text-xs text-slate-600">{cargando ? '' : falta ?? ''}</p>
          <button type="button" disabled={cargando || guardando || !!falta} aria-describedby="lod-falta" onClick={() => void guardar()} className={principal}>
            {guardando ? 'Guardando…' : lodId ? 'Sumar' : 'Crear'}
          </button>
        </div>
      }
    >
      {fallo ? (
        <p role="alert" className="text-sm text-slate-700">{fallo}{' '}
          <button type="button" onClick={cargar} className="min-h-[2.75rem] font-semibold text-brand-700 underline">Reintentar</button>
        </p>
      ) : cargando ? <p role="status" className="text-sm text-slate-600">Trayendo la LoD…</p> : (
        <div className="space-y-4">
          {!lodId ? (
            <p className="text-sm text-slate-700">
              Cada jugador va por su cuenta, los equipos se arman en el día y cada partido suma al ranking. No hay que inscribir equipos ni armar fases, y cada tres meses arranca un ranking nuevo.
            </p>
          ) : null}
          {!lodId ? (
            <div>
              <label htmlFor="lod-nombre" className="text-sm font-semibold text-slate-900">Nombre</label>
              <p className="text-xs text-slate-600">Sin la modalidad. Por ejemplo: LoD Moran.</p>
              <input id="lod-nombre" className={`${campo} mt-1.5`} maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {(['Foam', 'Cloth'] as const).map((m) => (
              <fieldset key={m}>
                <legend className="mb-1 text-sm font-semibold text-slate-900">{m}</legend>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {TODAS.filter((t) => t.modalidad === m).map(({ clave, categoria }) => {
                    const ya = existen.has(clave);
                    return (
                      <label key={clave} className={`flex min-h-[2.75rem] items-center gap-3 px-3 text-sm font-semibold ${ya ? 'text-slate-600' : 'cursor-pointer text-slate-900'}`}>
                        <input type="checkbox" aria-label={clave} disabled={ya} checked={ya || elegidas.includes(clave)}
                          className="h-5 w-5 shrink-0 rounded border-slate-400 text-brand-600"
                          onChange={() => setElegidas((v) => (v.includes(clave) ? v.filter((x) => x !== clave) : [...v, clave]))} />
                        {categoria}
                        {ya ? <span className="ml-auto text-xs font-normal">Ya está</span> : null}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        </div>
      )}
    </MarcoAsistente>
  );
}
