import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useConfirm, useToast } from '../../shared/components/Toast/ToastProvider';
import { useOrganizacion } from '../../app/providers/OrganizacionContext';
import { diaPartido } from '../../shared/utils/fechaPartido';
import type { Partido } from '../../types';
import CuerpoArbitralModal from '../competencias/modals/CuerpoArbitralModal';
import GestionPlanillerosModal from '../competencias/modals/GestionPlanillerosModal';
import { contarSorteo } from '../arbitros/arbitrosService';
import AsignarArbitro from './AsignarArbitro';
import FormularioJornada from './FormularioJornada';
import PorJugar from './PorJugar';
import { BTN_PRI, BTN_SEC, CAMPO, SELECTOR, TARJETA } from './estilos';
import { avisarJornada, editarJornada, eliminarJornada, getJornada, guardarPrograma, sortearArbitros, type DetalleJornada, type PartidoJornada } from './jornadasService';
import {
  acomodar, agregar, canchasDe, categoria, choquesDe, elegirProximos, fechaDeFila, filasDe, horaDe, minutoDe, minutoDeHora, nombreLugar, ordenar, seMueve, textoPrograma, titulo, type Fila,
} from './programa';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const firma = (filas: Fila[]) => JSON.stringify(filas.map((f) => [f.partido._id, f.minuto, f.lugar, f.cancha]).sort());
const SITUACION: Partial<Record<PartidoJornada['estado'], string>> = { en_juego: 'En juego', finalizado: 'Terminado', suspendido: 'Suspendido', cancelado: 'Cancelado' };

const paraModal = (p: PartidoJornada): Partido => ({
  id: p._id, fecha: p.fecha, rival: '', estado: p.estado, faseId: p.fase?._id,
  equipoLocal: p.local ? { id: p.local._id, nombre: p.local.nombre } : undefined,
  equipoVisitante: p.visitante ? { id: p.visitante._id, nombre: p.visitante.nombre } : undefined,
} as Partido);

/** Un día de cancha: qué se juega, dónde, a qué hora y quién arbitra. */
export default function JornadaPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { organizacionSeleccionada } = useOrganizacion();
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [datos, setDatos] = useState<DetalleJornada | null>(null);
  const [filas, setFilas] = useState<Fila[]>([]);
  const [error, setError] = useState('');
  const [ocupada, setOcupada] = useState('');
  const [editando, setEditando] = useState(false);
  const [asignando, setAsignando] = useState(false);
  const [eligiendo, setEligiendo] = useState<PartidoJornada | null>(null);
  const [accesos, setAccesos] = useState<PartidoJornada | null>(null);

  const mostrar = useCallback((d: DetalleJornada) => { setDatos(d); setFilas(filasDe(d)); setError(''); }, []);
  const cargar = useCallback(async () => {
    try {
      mostrar(await getJornada(id));
    } catch (e) {
      setError((e as Error)?.message || 'No pudimos cargar la jornada.');
    }
  }, [id, mostrar]);
  useEffect(() => { setDatos(null); void cargar(); }, [cargar]);

  const choques = useMemo(() => (datos ? choquesDe(filas, datos) : new Map()), [filas, datos]);
  const sucio = useMemo(() => !!datos && firma(filas) !== firma(filasDe(datos)), [filas, datos]);
  // Cerrar la pestaña con cambios pide confirmación.
  useEffect(() => {
    if (!sucio) return undefined;
    const frenar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', frenar);
    return () => window.removeEventListener('beforeunload', frenar);
  }, [sucio]);

  if (!datos) {
    return error
      ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error} <button type="button" onClick={() => void cargar()} className="font-semibold underline">Reintentar</button></p>
      : <p role="status" className="text-sm text-slate-600">Cargando la jornada…</p>;
  }

  const { jornada } = datos;
  const { lugares, minutosPorPartido } = jornada;
  const dia = diaPartido(jornada.fechaInicio);
  const inicio = minutoDe(jornada.fechaInicio, dia);
  const enPrograma = new Set(filas.map((f) => f.partido._id));
  // Lo que se sacó y todavía no se guardó vuelve a la lista de por jugar.
  const porJugar = [...datos.porJugar, ...datos.programa.filter(seMueve).map((p) => ({ ...p, motivo: 'sin_fecha' as const }))].filter((p) => !enPrograma.has(p._id));
  const graves = filas.filter((f) => choques.get(f.partido._id)?.some((c: { grave: boolean }) => c.grave)).length;
  const conRegla = filas.some((f) => f.partido.fase?.conRegla && f.partido.propio && f.partido.estado === 'programado');
  const cambiar = (partidoId: string, c: Partial<Fila>) => setFilas((fs) => fs.map((f) => (f.partido._id === partidoId ? { ...f, ...c } : f)));
  const sumar = (ps: PartidoJornada[], lugar: number) => setFilas((fs) => ps.reduce((acc, p) => agregar(acc, p, lugar, datos), fs));

  const accion = async (nombre: string, hacer: () => Promise<void>) => {
    setOcupada(nombre);
    try {
      await hacer();
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: (e as Error)?.message || 'Probá de nuevo.' });
    } finally {
      setOcupada('');
    }
  };
  const guardar = () => accion('guardar', async () => {
    if (graves && !(await confirm({ title: 'Hay partidos que se pisan', message: `${plural(graves, 'partido tiene', 'partidos tienen')} un choque marcado en rojo. Podés guardar igual y resolverlo después.`, confirmLabel: 'Guardar igual' }))) return;
    mostrar(await guardarPrograma(id, jornada.revision, filas.map((f) => ({
      partido: f.partido._id,
      // Lo que no se tocó viaja con su fecha exacta.
      fecha: minutoDe(f.partido.fecha, dia) === f.minuto && f.partido.motivo !== 'sin_fecha' ? f.partido.fecha : fechaDeFila(f, dia),
      lugar: f.lugar, cancha: f.cancha,
    }))));
    addToast({ type: 'success', title: 'Programa guardado', message: 'Cuando esté listo, avisales a los equipos.' });
  });
  const avisar = () => accion('avisar', async () => {
    const r = await avisarJornada(id);
    addToast({ type: 'success', title: 'Avisados', message: `${plural(r.equipos, 'equipo', 'equipos')} y ${plural(r.arbitros, 'árbitro', 'árbitros')}.` });
    await cargar();
  });
  const sortear = () => accion('sortear', async () => {
    const r = await sortearArbitros(id, false);
    addToast({ type: 'success', title: 'Sorteo listo', message: `${contarSorteo(r)}${r.sinRegla ? ` ${plural(r.sinRegla, 'partido es', 'partidos son')} de una liga sin esa regla.` : ''}` });
    await cargar();
  });
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoPrograma(jornada, filas));
      addToast({ type: 'success', title: 'Programa copiado', message: 'Pegalo en el grupo de WhatsApp.' });
    } catch {
      addToast({ type: 'info', title: 'No se pudo copiar', message: 'El navegador no lo permitió.' });
    }
  };
  const eliminar = async () => {
    if (!(await confirm({ title: 'Eliminar jornada', message: 'Sus partidos no se borran: vuelven a quedar sin fecha.', confirmLabel: 'Eliminar', danger: true }))) return;
    await accion('eliminar', async () => { await eliminarJornada(id); navigate('/jornadas'); });
  };

  const fila = (f: Fila) => {
    const p = f.partido;
    const mueve = seMueve(p);
    const canchas = canchasDe(lugares[f.lugar]);
    const nombre = titulo(p);
    return (
      <li key={p._id} className="grid gap-x-4 gap-y-2 py-3 text-sm sm:grid-cols-[auto_1fr_auto] sm:items-start">
        <div className="flex flex-wrap gap-2">
          {mueve ? (
            <>
              <input type="time" aria-label={`Hora de ${nombre}`} value={horaDe(f.minuto)} onChange={(e) => e.target.value && cambiar(p._id, { minuto: minutoDeHora(e.target.value, inicio) })} onBlur={() => setFilas(ordenar)} className={CAMPO} />
              {(canchas.length > 1 || f.cancha) && (
                <select aria-label={`Cancha de ${nombre}`} value={f.cancha ?? ''} onChange={(e) => cambiar(p._id, { cancha: e.target.value || null })} className={SELECTOR}>
                  {!canchas.includes(f.cancha) && <option value={f.cancha ?? ''}>{f.cancha ?? 'Sin cancha'}</option>}
                  {canchas.map((c) => <option key={c ?? ''} value={c ?? ''}>{c ?? 'Sin cancha'}</option>)}
                </select>
              )}
            </>
          ) : <span className="font-semibold text-slate-900">{[horaDe(f.minuto), f.cancha].filter(Boolean).join(' · ')}</span>}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="break-words font-semibold text-slate-900">
            {nombre}
            {SITUACION[p.estado] && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{SITUACION[p.estado]}</span>}
          </p>
          <p className="text-slate-600">{categoria(p)}</p>
          {p.personas.filter((x) => !x.equipo).length > 0 && <p className="text-slate-700">{p.personas.filter((x) => !x.equipo).map((x) => `${x.puesto}: ${x.nombre}`).join(' · ')}</p>}
          {p.arbitran.length > 0 && <p className="text-slate-700">Arbitran: {p.arbitran.map((e) => `${e.nombre} (${e.anotados} de ${e.pide})`).join(', ')}</p>}
          {(choques.get(p._id) ?? []).map((c: { grave: boolean; texto: string }) => <p key={c.texto} className={`font-medium ${c.grave ? 'text-rose-700' : 'text-amber-800'}`}>{c.texto}</p>)}
        </div>
        {(mueve || (p.propio && p.estado === 'programado')) && (
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {mueve && lugares.length > 1 && (
              <select
                aria-label={`Sede de ${nombre}`} value={f.lugar} className={SELECTOR}
                onChange={(e) => setFilas((fs) => agregar(fs.filter((x) => x !== f), p, Number(e.target.value), datos))}
              >
                {lugares.map((l, i) => <option key={i} value={i}>{nombreLugar(l, i)}</option>)}
              </select>
            )}
            <button type="button" className={BTN_SEC} disabled={sucio} aria-label={`Árbitros de ${nombre}`} onClick={() => setEligiendo(p)}>Árbitros</button>
            <button type="button" className="min-h-11 px-2 text-sm font-semibold text-rose-700 hover:underline" aria-label={`Sacar ${nombre}`} onClick={() => setFilas((fs) => fs.filter((x) => x !== f))}>Sacar</button>
          </div>
        )}
      </li>
    );
  };

  const cuando = new Date(jornada.fechaInicio).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Link to="/jornadas" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">← Jornadas</Link>
        <div>
          <h1 className="break-words text-2xl font-semibold text-slate-900">{jornada.nombre}</h1>
          <p className="text-sm text-slate-700 first-letter:uppercase">{cuando}</p>
          <p className="text-sm text-slate-600">{lugares.map((l, i) => `${l.ubicacion || 'Sede a confirmar'} (${plural(canchasDe(lugares[i]).length, 'cancha', 'canchas')})`).join(' y ')} · {minutosPorPartido} minutos por partido</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BTN_SEC} disabled={sucio} onClick={() => setEditando(true)}>Editar día y sedes</button>
          <button type="button" className={BTN_SEC} disabled={!filas.length} onClick={() => void copiar()}>Copiar programa</button>
          <button type="button" className="min-h-11 px-2 text-sm font-semibold text-rose-700 hover:underline disabled:opacity-50" disabled={!!ocupada} onClick={() => void eliminar()}>Eliminar</button>
        </div>
      </header>

      {!sucio && jornada.sinAvisar > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="min-w-0 flex-1 basis-60"><strong className="font-semibold">{plural(jornada.sinAvisar, 'partido', 'partidos')} con cambios sin avisar.</strong> Cada equipo y cada árbitro recibe un solo aviso con lo suyo.</p>
          <button type="button" className={BTN_PRI} disabled={!!ocupada} onClick={() => void avisar()}>{ocupada === 'avisar' ? 'Avisando…' : 'Avisar'}</button>
        </section>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          {lugares.map((l, i) => {
            const suyas = filas.filter((f) => f.lugar === i);
            const ultimo = Math.max(...suyas.map((f) => f.minuto));
            return (
              <section key={i} className={TARJETA} aria-label={`Programa en ${nombreLugar(l, i)}`}>
                <h2 className="break-words text-lg font-semibold text-slate-900">{l.ubicacion || 'Programa'}</h2>
                <p className="text-sm text-slate-600">
                  {suyas.length ? `${plural(suyas.length, 'partido', 'partidos')}, de ${horaDe(Math.min(...suyas.map((f) => f.minuto)))} a ${horaDe(ultimo + minutosPorPartido)}` : 'Sumá partidos desde la lista de por jugar.'}
                </p>
                <ul className="mt-2 divide-y divide-slate-100">{suyas.map(fila)}</ul>
              </section>
            );
          })}
          {filas.length > 0 && (
            <section className={TARJETA} aria-labelledby="titulo-herramientas">
              <h2 id="titulo-herramientas" className="text-lg font-semibold text-slate-900">Organizar</h2>
              <p className="mt-1 text-sm text-slate-600">Al acomodar, nadie juega ni arbitra dos partidos a la vez y, si se puede, ningún equipo juega dos seguidos.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={BTN_SEC} onClick={() => setFilas((fs) => acomodar(fs, datos))}>Acomodar horarios</button>
                <button type="button" className={BTN_SEC} disabled={sucio} onClick={() => setAsignando(true)}>Asignar un árbitro</button>
                {conRegla && <button type="button" className={BTN_SEC} disabled={sucio || !!ocupada} onClick={() => void sortear()}>{ocupada === 'sortear' ? 'Sorteando…' : 'Sortear equipos árbitros'}</button>}
              </div>
              {sucio && <p className="mt-2 text-sm text-slate-600">Para elegir árbitros, primero guardá el programa.</p>}
            </section>
          )}
        </div>
        <PorJugar partidos={porJugar} lugares={lugares} onSumar={sumar} onSumarProximos={(de, n, lugar) => sumar(elegirProximos(de, filas, n, lugar), lugar)} />
      </div>

      {sucio && (
        <div className="sticky bottom-[calc(var(--alto-barra-inferior,0px)+0.5rem)] z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-300 bg-white p-3 shadow-lg" role="region" aria-label="Cambios sin guardar">
          <p className="text-sm font-semibold text-slate-900">Cambios sin guardar{graves > 0 && <span className="text-rose-700"> · {plural(graves, 'choque', 'choques')}</span>}</p>
          <div className="flex gap-2">
            <button type="button" className={BTN_SEC} disabled={!!ocupada} onClick={() => setFilas(filasDe(datos))}>Descartar</button>
            <button type="button" className={BTN_PRI} disabled={!!ocupada} onClick={() => void guardar()}>{ocupada === 'guardar' ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </div>
      )}

      {editando && organizacionSeleccionada && (
        <FormularioJornada
          organizacionId={organizacionSeleccionada.id}
          jornada={jornada}
          onCerrar={() => setEditando(false)}
          onGuardar={async (d) => { mostrar(await editarJornada(id, d)); setEditando(false); addToast({ type: 'success', title: 'Jornada guardada' }); }}
        />
      )}
      {asignando && organizacionSeleccionada && (
        <AsignarArbitro
          organizacionId={organizacionSeleccionada.id}
          jornada={jornada}
          filas={filas}
          onCerrar={() => setAsignando(false)}
          onGuardado={(d, nombre, n) => { mostrar(d); setAsignando(false); addToast({ type: 'success', title: nombre, message: n ? `Va a ${plural(n, 'partido', 'partidos')}.` : 'Ya no va a ninguno en ese puesto.' }); }}
        />
      )}
      {eligiendo && (
        <CuerpoArbitralModal
          isOpen
          partido={paraModal(eligiendo)}
          partidosDeLaFase={[]}
          faseId={eligiendo.fase?._id}
          onClose={() => { setEligiendo(null); void cargar(); }}
          onOtrosAccesos={() => { setAccesos(eligiendo); setEligiendo(null); }}
        />
      )}
      <GestionPlanillerosModal
        isOpen={!!accesos}
        partidoId={accesos?._id}
        faseId={accesos?.fase?._id}
        fechaPartido={accesos?.fecha}
        subtitulo={accesos ? titulo(accesos) : undefined}
        onClose={() => { setAccesos(null); void cargar(); }}
      />
    </div>
  );
}
