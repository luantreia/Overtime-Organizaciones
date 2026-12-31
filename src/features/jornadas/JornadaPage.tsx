import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EllipsisHorizontalIcon } from '@heroicons/react/24/outline';
import { Tabs } from 'overtime-kit';
import { useConfirm, useToast } from '../../shared/components/Toast/ToastProvider';
import { useOrganizacion } from '../../app/providers/OrganizacionContext';
import { diaPartido } from '../../shared/utils/fechaPartido';
import type { Partido } from '../../types';
import CuerpoArbitralModal from '../competencias/modals/CuerpoArbitralModal';
import GestionPlanillerosModal from '../competencias/modals/GestionPlanillerosModal';
import ModalCargarResultado from '../partidos/components/modals/ModalCargarResultado';
import { ModalPartidoAdmin } from '../partidos/components';
import { useAuth } from '../../app/providers/AuthContext';
import ModalBase from '../../shared/components/ModalBase/ModalBase';
import { contarSorteo } from '../arbitros/arbitrosService';
import AsignarArbitro from './AsignarArbitro';
import FormularioJornada from './FormularioJornada';
import FilaPartido from './FilaPartido';
import PartidoModal from './PartidoModal';
import PorJugar from './PorJugar';
import { BTN_PRI, BTN_SEC } from './estilos';
import { avisarJornada, editarJornada, eliminarJornada, getJornada, guardarPrograma, sortearArbitros, suspenderJornada, type DetalleJornada, type PartidoJornada } from './jornadasService';
import {
  acomodar, agregar, choquesDe, elegirProximos, fechaDeFila, filasDe, horaDe, minutoDe, minutoDeHora, nombreLugar, ordenar, seMueve, textoPrograma, titulo, type Choque, type Fila,
} from './programa';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const firma = (filas: Fila[]) => JSON.stringify(filas.map((f) => [f.partido._id, f.minuto, f.lugar, f.cancha]).sort());
type Vista = 'programa' | 'por-jugar';
const ACCION = 'flex min-h-12 w-full items-center text-left text-sm font-semibold hover:underline disabled:opacity-50';

const paraModal = (p: PartidoJornada): Partido => ({
  id: p._id, fecha: p.fecha, rival: '', estado: p.estado, faseId: p.fase?._id,
  marcadorLocal: p.marcador[0], marcadorVisitante: p.marcador[1],
  competencia: { id: p.competencia._id, nombre: p.competencia.nombre },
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
  const [vista, setVista] = useState<Vista>('programa');
  const [sede, setSede] = useState(0);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [resultado, setResultado] = useState<PartidoJornada | null>(null);
  const [estadisticas, setEstadisticas] = useState('');
  const { token } = useAuth();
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

  const choques = useMemo(() => (datos ? choquesDe(filas, datos) : new Map<string, Choque[]>()), [filas, datos]);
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
  const graves = filas.filter((f) => choques.get(f.partido._id)?.some((c) => c.grave)).length;
  const conRegla = filas.some((f) => f.partido.fase?.conRegla && f.partido.propio && f.partido.estado === 'programado');
  const programados = (estado: PartidoJornada['estado']) => datos.programa.filter((p) => p.propio && p.estado === estado).length;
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
  const guardar = async () => {
    let listo = false;
    await accion('guardar', async () => {
      if (graves && !(await confirm({ title: 'Hay partidos que se pisan', message: `${plural(graves, 'partido tiene', 'partidos tienen')} un choque marcado en rojo. Podés guardar igual y resolverlo después.`, confirmLabel: 'Guardar igual' }))) return;
      mostrar(await guardarPrograma(id, jornada.revision, filas.map((f) => ({
        partido: f.partido._id,
        // Lo que no se tocó viaja con su fecha exacta.
        fecha: minutoDe(f.partido.fecha, dia) === f.minuto && f.partido.motivo !== 'sin_fecha' ? f.partido.fecha : fechaDeFila(f, dia),
        lugar: f.lugar, cancha: f.cancha,
      }))));
      addToast({ type: 'success', title: 'Programa guardado', message: 'Cuando esté listo, avisales a los equipos.' });
      listo = true;
    });
    return listo;
  };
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

  const suspender = async (reanudar: boolean) => {
    const cuantos = programados(reanudar ? 'suspendido' : 'programado');
    if (!reanudar && !(await confirm({
      title: 'Suspender la jornada', confirmLabel: 'Suspender', danger: true,
      message: `${cuantos === 1 ? 'Se suspende el partido que falta' : `Se suspenden los ${cuantos} partidos que faltan`} y les avisamos ahora a los equipos y árbitros que ya lo sabían. Después podés pasar la jornada a otro día.`,
    }))) return;
    await accion('suspender', async () => {
      const r = await suspenderJornada(id, reanudar);
      const quienes = [r.equipos && plural(r.equipos, 'equipo', 'equipos'), r.arbitros && plural(r.arbitros, 'árbitro', 'árbitros')].filter(Boolean).join(' y ');
      const avisados = quienes ? ` Avisamos a ${quienes}.` : '';
      addToast({ type: 'success', title: reanudar ? 'Jornada reanudada' : 'Jornada suspendida', message: reanudar ? 'Falta avisarles a los equipos.' : `${plural(r.partidos, 'partido', 'partidos')}.${avisados}` });
      await cargar();
    });
  };
  const elegirArbitros = async (p: PartidoJornada) => {
    if (sucio && !(await guardar())) return;
    setAbierto(null);
    setEligiendo(p);
  };

  // La medianoche del día de la jornada: desde ahí la pantalla sirve para jugarla, no para armarla.
  const ahora = (Date.now() - +new Date(`${dia}T00:00:00`)) / 60000;
  const esElDia = ahora >= 0;
  const jugando = esElDia && vista === 'programa';
  const terminados = filas.filter((f) => f.partido.estado === 'finalizado').length;
  const sedeVista = Math.min(sede, lugares.length - 1);
  const filaAbierta = filas.find((f) => f.partido._id === abierto);
  const conPestanas = !esElDia || vista === 'por-jugar' || !filas.length;
  const alMenu = (hacer: () => void) => () => { setMenu(false); hacer(); };
  const acomodarTodo = () => setFilas((fs) => acomodar(fs, datos));

  const cuando = new Date(jornada.fechaInicio).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return (
    <div className="relative -my-3 min-h-[28rem] flex-1 sm:-my-4">
      <div className="absolute inset-0 flex flex-col gap-3">
        <header className="flex shrink-0 items-center gap-2">
          <Link to="/jornadas" aria-label="Volver a Jornadas" className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xl text-slate-700 hover:bg-slate-100">←</Link>
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-2 break-words text-lg font-semibold leading-tight text-slate-900 sm:text-xl">{jornada.nombre}</h1>
            <p className="truncate text-sm text-slate-600 first-letter:uppercase">{esElDia && filas.length ? `${terminados} de ${plural(filas.length, 'partido terminado', 'partidos terminados')}` : cuando}</p>
          </div>
          {filas.length > 0 && !esElDia && (
            <div className="hidden gap-2 lg:flex">
              <button type="button" className={BTN_SEC} onClick={acomodarTodo}>Acomodar horarios</button>
              <button type="button" className={BTN_SEC} disabled={sucio} onClick={() => setAsignando(true)}>Asignar árbitro</button>
              <button type="button" className={BTN_SEC} onClick={() => void copiar()}>Copiar programa</button>
            </div>
          )}
          <button type="button" aria-label="Más acciones" onClick={() => setMenu(true)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"><EllipsisHorizontalIcon className="h-6 w-6" aria-hidden="true" /></button>
        </header>

        {sucio ? (
          <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white py-1.5 pl-3 pr-1.5" role="region" aria-label="Cambios sin guardar">
            <p className="min-w-0 text-sm font-semibold leading-tight text-slate-900">Sin guardar{graves > 0 && <span className="block text-xs text-rose-700">{plural(graves, 'choque', 'choques')}</span>}</p>
            <div className="flex shrink-0 gap-2">
              <button type="button" className={`${BTN_SEC} px-3`} disabled={!!ocupada} onClick={() => setFilas(filasDe(datos))}>Descartar</button>
              <button type="button" className={BTN_PRI} disabled={!!ocupada} onClick={() => void guardar()}>{ocupada === 'guardar' ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </div>
        ) : jornada.sinAvisar > 0 && (
          <section className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 py-1.5 pl-3 pr-1.5 text-sm text-amber-900">
            <p className="min-w-0 font-semibold">{plural(jornada.sinAvisar, 'cambio', 'cambios')} sin avisar<span className="hidden font-normal sm:inline">. Cada equipo y cada árbitro recibe un solo aviso con lo suyo.</span></p>
            <button type="button" className={BTN_PRI} disabled={!!ocupada} onClick={() => void avisar()}>{ocupada === 'avisar' ? 'Avisando…' : 'Avisar'}</button>
          </section>
        )}

        {conPestanas && (
          <Tabs
            aria-label="Qué ver de la jornada" variante="segmentado" fullWidth value={vista} onChange={(v) => setVista(v as Vista)}
            className={`shrink-0 [&>button]:min-h-11 ${esElDia ? '' : 'lg:hidden'}`}
            items={[{ id: 'programa', label: `Programa (${filas.length})` }, { id: 'por-jugar', label: `Por jugar (${porJugar.filter((p) => p.motivo !== 'con_fecha').length})` }]}
          />
        )}

        {vista === 'programa' && lugares.length > 1 && (
          <div role="group" aria-label="Sede" className="flex shrink-0 gap-2 overflow-x-auto lg:hidden">
            {lugares.map((l, i) => (
              <button
                key={i} type="button" aria-pressed={i === sedeVista} onClick={() => setSede(i)}
                className={`min-h-11 flex-1 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${i === sedeVista ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-300 bg-white text-slate-700'}`}
              >
                {nombreLugar(l, i)} ({filas.filter((f) => f.lugar === i).length})
              </button>
            ))}
          </div>
        )}

        {/* Lo único que scrollea. En la computadora se ven todas las sedes y lo que falta jugar a la vez. */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className={`gap-5 lg:grid lg:items-start ${esElDia && vista === 'programa' ? 'lg:grid-cols-2' : 'lg:grid-cols-[minmax(0,1fr)_19rem]'}`}>
            <div className={`${vista === 'programa' ? '' : 'hidden lg:grid'} gap-5 lg:grid ${esElDia && vista === 'programa' ? 'lg:col-span-2' : ''} ${lugares.length > 1 ? 'lg:grid-cols-2' : ''}`}>
              {lugares.map((l, i) => {
                const suyas = filas.filter((f) => f.lugar === i);
                const ultimo = Math.max(...suyas.map((f) => f.minuto));
                return (
                  <section key={i} className={i === sedeVista ? '' : 'hidden lg:block'} aria-label={`Programa en ${nombreLugar(l, i)}`}>
                    <h2 className="mb-2 flex flex-wrap items-baseline gap-x-2 text-base font-semibold text-slate-900">
                      {l.ubicacion || 'Programa'}
                      {suyas.length > 0 && <span className="text-sm font-normal text-slate-600">{plural(suyas.length, 'partido', 'partidos')}, de {horaDe(Math.min(...suyas.map((f) => f.minuto)))} a {horaDe(ultimo + minutosPorPartido)}</span>}
                    </h2>
                    {suyas.length ? (
                      <ul className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        {suyas.map((f) => (
                          <FilaPartido
                            key={f.partido._id} fila={f} choques={choques.get(f.partido._id) ?? []} sucio={sucio} esElDia={esElDia}
                            paso={ahora >= f.minuto + minutosPorPartido} onAbrir={() => setAbierto(f.partido._id)} onResultado={() => setResultado(f.partido)}
                          />
                        ))}
                      </ul>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600">
                        <p>Todavía no hay partidos acá.</p>
                        <button type="button" className={`${BTN_SEC} mt-3 ${esElDia ? '' : 'lg:hidden'}`} onClick={() => setVista('por-jugar')}>Elegir de los que faltan</button>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
            <div className={`${vista === 'por-jugar' ? '' : 'hidden'} ${jugando ? '' : 'lg:block'}`}>
              <PorJugar partidos={porJugar} lugares={lugares} onSumar={sumar} onSumarProximos={(de, n, lugar) => sumar(elegirProximos(de, filas, n, lugar), lugar)} />
            </div>
          </div>
        </div>

        {vista === 'programa' && filas.length > 0 && !esElDia && (
          <div className="flex shrink-0 gap-2 lg:hidden">
            <button type="button" className={`${BTN_SEC} flex-1 px-2`} onClick={acomodarTodo}>Acomodar horarios</button>
            <button type="button" className={`${BTN_SEC} flex-1 px-2`} disabled={sucio} onClick={() => setAsignando(true)}>Asignar árbitro</button>
          </div>
        )}
        {jugando && programados('programado') > 0 && (
          <button type="button" className="min-h-11 shrink-0 self-center px-3 text-sm font-semibold text-rose-700 hover:underline disabled:opacity-50" disabled={sucio || !!ocupada} onClick={() => void suspender(false)}>{ocupada === 'suspender' ? 'Suspendiendo…' : 'Suspender la jornada'}</button>
        )}
      </div>

      {menu && (
        <ModalBase isOpen onClose={() => setMenu(false)} title={jornada.nombre} size="sm" bodyClassName="p-4 sm:p-5">
          <p className="pt-2 text-sm text-slate-600">{lugares.map((l) => l.ubicacion || 'Sede a confirmar').join(' y ')} · {minutosPorPartido} minutos por partido</p>
          <div className="mt-2 divide-y divide-slate-100 text-slate-900">
            <button type="button" className={ACCION} disabled={sucio} onClick={alMenu(() => setEditando(true))}>Editar día y sedes</button>
            {esElDia && <button type="button" className={ACCION} onClick={alMenu(() => setVista('por-jugar'))}>Sumar partidos</button>}
            {esElDia && filas.length > 0 && <button type="button" className={ACCION} disabled={sucio} onClick={alMenu(() => setAsignando(true))}>Asignar árbitro</button>}
            {filas.length > 0 && <button type="button" className={ACCION} onClick={alMenu(() => void copiar())}>Copiar programa</button>}
            {conRegla && <button type="button" className={ACCION} disabled={sucio || !!ocupada} onClick={alMenu(() => void sortear())}>Sortear equipos árbitros</button>}
            {programados('suspendido') > 0 && <button type="button" className={ACCION} disabled={sucio || !!ocupada} onClick={alMenu(() => void suspender(true))}>Reanudar los partidos suspendidos</button>}
            {programados('programado') > 0 && <button type="button" className={`${ACCION} text-rose-700`} disabled={sucio || !!ocupada} onClick={alMenu(() => void suspender(false))}>Suspender la jornada</button>}
            <button type="button" className={`${ACCION} text-rose-700`} disabled={!!ocupada} onClick={alMenu(() => void eliminar())}>Eliminar la jornada</button>
          </div>
          {sucio && <p className="mt-2 text-sm text-slate-600">Para usar las demás acciones, primero guardá los cambios.</p>}
        </ModalBase>
      )}
      {filaAbierta && (
        <PartidoModal
          fila={filaAbierta} lugares={lugares} choques={choques.get(filaAbierta.partido._id) ?? []} sucio={sucio} esElDia={esElDia}
          onHora={(h) => cambiar(filaAbierta.partido._id, { minuto: minutoDeHora(h, inicio) })}
          onCancha={(cancha) => cambiar(filaAbierta.partido._id, { cancha })}
          onLugar={(lugar) => { setFilas((fs) => agregar(fs.filter((x) => x !== filaAbierta), filaAbierta.partido, lugar, datos)); setSede(lugar); }}
          onArbitros={() => void elegirArbitros(filaAbierta.partido)}
          onResultado={() => { setAbierto(null); setResultado(filaAbierta.partido); }}
          onSacar={() => { setAbierto(null); setFilas((fs) => fs.filter((x) => x !== filaAbierta)); }}
          onCerrar={() => { setAbierto(null); setFilas(ordenar); }}
        />
      )}
      {resultado && (
        <ModalCargarResultado
          partido={paraModal(resultado)}
          onClose={() => setResultado(null)}
          onEstadisticas={() => { setEstadisticas(resultado._id); setResultado(null); }}
          onGuardado={() => { setResultado(null); addToast({ type: 'success', title: 'Resultado guardado' }); void cargar(); }}
        />
      )}
      {estadisticas && (
        <ModalPartidoAdmin
          partidoId={estadisticas} token={token ?? ''}
          onClose={() => { setEstadisticas(''); void cargar(); }}
          onPartidoEliminado={() => { setEstadisticas(''); void cargar(); }}
        />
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
