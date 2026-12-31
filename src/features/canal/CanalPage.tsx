import { useCallback, useEffect, useRef, useState } from 'react';
import { StarIcon as EstrellaLlena } from '@heroicons/react/24/solid';
import { StarIcon, TrashIcon } from '@heroicons/react/24/outline';
import SinOrganizacion from '../../shared/components/SinOrganizacion/SinOrganizacion';
import { useConfirm, useToast } from '../../shared/components/Toast/ToastProvider';
import { useOrganizacion } from '../../app/providers/OrganizacionContext';
import { PUBLIC_URL } from '../../shared/utils/publicUrl';
import { BTN_PRI, BTN_SEC, CAMPO, ETIQUETA, TARJETA } from '../jornadas/estilos';
import ElegirVideos from './ElegirVideos';
import {
  agregarFuente, cambiarVivos, getCanal, guardarCanal, nombreVideo, quitarFuente, sacarVideo, sumarPorLink,
  type CambiosCanal, type CanalOrganizacion, type FuenteYoutube,
} from './canalService';

const BTN_ICONO = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100';
const cuantos = (n: number) => (n === 1 ? '1 video' : `${n} videos`);

const Estado = ({ d }: { d: CanalOrganizacion }) => {
  const faltan = d.minimo - d.cantidad;
  const texto = {
    visible: 'Tu canal está en Overtime TV.',
    faltanVideos: `Aparece solo en Overtime TV cuando llegue a ${d.minimo} videos: ${faltan === 1 ? 'falta 1' : `faltan ${faltan}`}.`,
    apagado: 'Lo apagaste: nadie lo ve en Overtime TV.',
    oculto: 'Overtime ocultó este canal. Escribinos si creés que es un error.',
  }[d.estado];
  const color = d.estado === 'visible' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : d.estado === 'oculto' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-amber-200 bg-amber-50 text-amber-900';
  return (
    <div role="status" className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${color}`}>
      <span>{texto}</span>
      {d.estado === 'visible' && (
        <a className="font-semibold underline" href={`${PUBLIC_URL}/tv?canal=${d.canal.slug}`} target="_blank" rel="noreferrer">Ver en la TV</a>
      )}
    </div>
  );
};

/** El canal de Overtime TV de la organización: se arma solo y acá se ajusta. */
export default function CanalPage() {
  const { organizacionSeleccionada } = useOrganizacion();
  const organizacionId = organizacionSeleccionada?.id;
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [datos, setDatos] = useState<CanalOrganizacion | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [form, setForm] = useState({ nombre: '', descripcion: '' });
  const [cuenta, setCuenta] = useState('');
  const [link, setLink] = useState({ url: '', titulo: '' });
  const [eligiendo, setEligiendo] = useState<FuenteYoutube | null>(null);
  // Si cambia de organización mientras algo está en camino, esa respuesta ya no vale.
  const actual = useRef(organizacionId);
  actual.current = organizacionId;

  const cargar = useCallback(async () => {
    if (!organizacionId) return;
    try {
      const d = await getCanal(organizacionId);
      if (actual.current !== organizacionId) return;
      setDatos(d);
      setError('');
    } catch (e) {
      if (actual.current === organizacionId) setError((e as Error)?.message || 'No pudimos cargar el canal.');
    }
  }, [organizacionId]);
  useEffect(() => {
    setDatos(null);
    setEligiendo(null);
    void cargar();
  }, [cargar]);

  const nombre = datos?.canal.nombre;
  const descripcion = datos?.canal.descripcion ?? '';
  useEffect(() => setForm({ nombre: nombre ?? '', descripcion }), [nombre, descripcion]);

  if (!organizacionSeleccionada || !organizacionId) return <SinOrganizacion />;

  const ejecutar = async (accion: () => Promise<CanalOrganizacion>, exito?: string) => {
    setOcupado(true);
    try {
      const d = await accion();
      if (actual.current === organizacionId) setDatos(d);
      if (exito) addToast({ type: 'success', title: exito });
      return true;
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo guardar', message: (e as Error)?.message });
      return false;
    } finally {
      setOcupado(false);
    }
  };
  const guardar = (cambios: CambiosCanal, exito?: string) => ejecutar(() => guardarCanal(organizacionId, cambios), exito);

  const quitarCuenta = async (f: FuenteYoutube) => {
    const ok = await confirm({ title: `¿Sacar ${f.nombre || 'esta cuenta'}?`, message: 'Los videos que ya elegiste quedan en el canal.', confirmLabel: 'Sacar' });
    if (ok) await ejecutar(() => quitarFuente(organizacionId, f.channelId));
  };
  const sumarLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await ejecutar(async () => {
      const r = await sumarPorLink(organizacionId, link);
      addToast(r.sumados ? { type: 'success', title: 'Video sumado' } : { type: 'info', title: 'Ese video ya está en el canal' });
      return getCanal(organizacionId);
    });
    if (ok) setLink({ url: '', titulo: '' });
  };

  const d = datos;
  const cambioTexto = !!d && (form.nombre.trim() !== d.canal.nombre || form.descripcion.trim() !== descripcion);
  const alternarEquipo = (id: string) => guardar({ equiposExcluidos: d!.equipos.filter((x) => (x._id === id ? x.incluido : !x.incluido)).map((x) => x._id) });
  const alternarCompetencia = (id: string) => guardar({ competenciasExcluidas: d!.competencias.filter((x) => (x._id === id ? x.incluida : !x.incluida)).map((x) => x._id) });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">Canal de TV</h1>
      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error} <button type="button" className="font-semibold underline" onClick={() => void cargar()}>Reintentar</button>
        </p>
      )}
      {!d && !error && <p role="status" className="text-sm text-slate-600">Cargando el canal…</p>}

      {d && (
        <>
          <Estado d={d} />

          <section className={`${TARJETA} space-y-3`} aria-labelledby="canal-datos">
            <h2 id="canal-datos" className="text-base font-semibold text-slate-900">Datos</h2>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void guardar({ nombre: form.nombre, descripcion: form.descripcion }, 'Canal guardado'); }}>
              <label className={ETIQUETA}>Nombre
                <input required maxLength={60} className={`${CAMPO} mt-1 w-full`} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
              </label>
              <label className={ETIQUETA}>Descripción
                <input maxLength={280} className={`${CAMPO} mt-1 w-full`} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={d.canal.activo} disabled={ocupado} onChange={(e) => void guardar({ activo: e.target.checked })} />
                  Mostrarlo en Overtime TV
                </label>
                <button type="submit" className={BTN_PRI} disabled={ocupado || !cambioTexto || !form.nombre.trim()}>Guardar</button>
              </div>
            </form>
          </section>

          <section className={`${TARJETA} space-y-3`} aria-labelledby="canal-solos">
            <div>
              <h2 id="canal-solos" className="text-base font-semibold text-slate-900">Entran solos</h2>
              <p className="text-sm text-slate-600">Los partidos con video de tus equipos y selecciones, jueguen donde jueguen, y los de tus competencias.</p>
            </div>
            {d.equipos.length === 0 && <p className="text-sm text-slate-600">Todavía no tenés equipos afiliados. Afilialos desde Organización y sus partidos entran al canal.</p>}
            <ul className="grid gap-x-6 sm:grid-cols-2">
              {d.equipos.map((e) => (
                <li key={e._id}>
                  <label className="flex min-h-11 items-center gap-2 text-sm text-slate-900">
                    <input type="checkbox" checked={e.incluido} disabled={ocupado} onChange={() => void alternarEquipo(e._id)} />
                    <span className="min-w-0 truncate">{e.nombre}</span>
                    <span className="shrink-0 text-slate-600">{e.seleccion ? 'selección · ' : 'equipo · '}{cuantos(e.videos)}</span>
                  </label>
                </li>
              ))}
              {d.competencias.map((c) => (
                <li key={c._id}>
                  <label className="flex min-h-11 items-center gap-2 text-sm text-slate-900">
                    <input type="checkbox" checked={c.incluida} disabled={ocupado} onChange={() => void alternarCompetencia(c._id)} />
                    <span className="min-w-0 truncate">{c.nombre}</span>
                    <span className="shrink-0 text-slate-600">competencia · {cuantos(c.videos)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${TARJETA} space-y-3`} aria-labelledby="canal-youtube">
            <div>
              <h2 id="canal-youtube" className="text-base font-semibold text-slate-900">Traer de YouTube</h2>
              <p className="text-sm text-slate-600">Agregá la cuenta que quieras, tuya o de otros, y elegí qué videos mostrar.</p>
            </div>
            <ul className="divide-y divide-slate-100">
              {d.canal.fuentesYoutube.map((f) => (
                <li key={f.channelId} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{f.nombre || f.channelId}</span>
                  <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" checked={f.vivos} disabled={ocupado} aria-label={`Mostrar los vivos de ${f.nombre || f.channelId}`} onChange={(e) => void ejecutar(() => cambiarVivos(organizacionId, f.channelId, e.target.checked))} />
                    Mostrar sus vivos
                  </label>
                  <button type="button" className={BTN_SEC} onClick={() => setEligiendo(f)}>Elegir videos</button>
                  <button type="button" className={BTN_ICONO} disabled={ocupado} aria-label={`Sacar ${f.nombre || f.channelId}`} onClick={() => void quitarCuenta(f)}><TrashIcon className="h-5 w-5" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            <form className="flex flex-wrap items-end gap-2" onSubmit={async (e) => { e.preventDefault(); if (await ejecutar(() => agregarFuente(organizacionId, cuenta))) setCuenta(''); }}>
              <label className={`${ETIQUETA} min-w-0 flex-1`}>Cuenta de YouTube
                <input className={`${CAMPO} mt-1 w-full`} placeholder="youtube.com/@cuenta" value={cuenta} onChange={(e) => setCuenta(e.target.value)} />
              </label>
              <button type="submit" className={BTN_SEC} disabled={ocupado || !cuenta.trim()}>Agregar cuenta</button>
            </form>
            <form className="flex flex-wrap items-end gap-2" onSubmit={sumarLink}>
              <label className={`${ETIQUETA} min-w-[12rem] flex-1`}>Link de un video
                <input className={`${CAMPO} mt-1 w-full`} placeholder="youtube.com/watch?v=…" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} />
              </label>
              <label className={`${ETIQUETA} min-w-[12rem] flex-1`}>Título
                <input className={`${CAMPO} mt-1 w-full`} value={link.titulo} onChange={(e) => setLink({ ...link, titulo: e.target.value })} />
              </label>
              <button type="submit" className={BTN_SEC} disabled={ocupado || !link.url.trim()}>Sumar video</button>
            </form>
          </section>

          <section className={`${TARJETA} space-y-2`} aria-labelledby="canal-videos">
            <h2 id="canal-videos" className="text-base font-semibold text-slate-900">En el canal ({d.total})</h2>
            {d.videos.length === 0 ? <p className="text-sm text-slate-600">Todavía no hay videos.</p> : (
              <>
                <p className="text-sm text-slate-600">La estrella lo pone primero en la página del canal.{d.total > d.videos.length ? ` Se ven los ${d.videos.length} más recientes.` : ''}</p>
                <ul className="divide-y divide-slate-100">
                  {d.videos.map((v) => {
                    const destacado = d.canal.destacados.includes(v._id);
                    const Estrella = destacado ? EstrellaLlena : StarIcon;
                    return (
                      <li key={v._id} className="flex items-center gap-3 py-2">
                        <img src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`} alt="" className="h-12 w-20 shrink-0 rounded object-cover" loading="lazy" />
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="truncate font-medium text-slate-900">{nombreVideo(v)}</p>
                          <p className="truncate text-xs text-slate-600">
                            {[v.competencia?.nombre, v.partido?.fecha && new Date(v.partido.fecha).toLocaleDateString('es-AR'), !v.enTv ? 'fuera de la TV' : !v.listo && 'esperando la duración de YouTube'].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <button
                          type="button" className={BTN_ICONO} disabled={ocupado} aria-pressed={destacado} aria-label={`Destacar ${nombreVideo(v)}`}
                          onClick={() => void guardar({ destacados: destacado ? d.canal.destacados.filter((id) => id !== v._id) : [...d.canal.destacados, v._id] })}
                        ><Estrella className={`h-5 w-5 ${destacado ? 'text-amber-500' : ''}`} aria-hidden="true" /></button>
                        {(v.origen === 'cargado' || v.origen === 'elegido') && (
                          <button type="button" className={BTN_ICONO} disabled={ocupado} aria-label={`Sacar ${nombreVideo(v)}`} onClick={() => void ejecutar(() => sacarVideo(organizacionId, v._id), 'Video sacado del canal')}>
                            <TrashIcon className="h-5 w-5" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
          {eligiendo && <ElegirVideos organizacionId={organizacionId} fuente={eligiendo} onCerrar={() => setEligiendo(null)} onSumados={() => void cargar()} />}
        </>
      )}
    </div>
  );
}
