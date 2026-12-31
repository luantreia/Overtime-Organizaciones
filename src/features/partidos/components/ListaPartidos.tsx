import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDaysIcon, ChevronRightIcon, FunnelIcon, ListBulletIcon, PencilSquareIcon } from '@heroicons/react/24/outline';
import { Tabs } from 'overtime-kit';
import { useToken } from '../../../app/providers/AuthContext';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { useFiltrosURL } from '../../../shared/hooks/useFiltrosURL';
import { formatFechaPartido } from '../../../shared/utils/fechaPartido';
import type { Partido } from '../../../types';
import CuerpoArbitralModal from '../../competencias/modals/CuerpoArbitralModal';
import GestionPlanillerosModal from '../../competencias/modals/GestionPlanillerosModal';
import { BTN_SEC } from '../../jornadas/estilos';
import { faltaCargar, faltaResultado, rivales } from '../utils/faltaResultado';
import { repartir, type Pestana } from '../utils/repartir';
import CalendarioPartidos from './CalendarioPartidos';
import FiltrosPartidos, { type Filtro } from './FiltrosPartidos';
import ModalAlineacionPartido from './modals/ModalAlineacionPartido';
import ModalBulkEditFechasPartidos from './modals/ModalBulkEditFechasPartidos';
import ModalCargarResultado from './modals/ModalCargarResultado';
import ModalInformacionPartido from './modals/ModalInformacionPartido';
import { ModalPartidoAdmin } from './modals/ModalPartidoAdmin';

type Abierto = { que: 'menu' | 'resultado' | 'estadisticas' | 'alineacion' | 'datos' | 'arbitros' | 'accesos'; partido: Partido } | null;
type Props = {
  /** El encabezado de la página. Sin él, se dice qué se está filtrando. */
  titulo?: ReactNode;
  partidos: Partido[];
  cargando?: boolean;
  filtros: Filtro[];
  onLimpiar: () => void;
  onRefresh: () => void;
  gestiona: (p: Partido) => boolean;
  /** Puede ver y cargar estadísticas. */
  stats: (p: Partido) => boolean;
  /** Hay partidos de varias competencias. */
  conLiga?: boolean;
  /** Los ve la organización que recibe la edición: no decide lo de la dueña. */
  anfitriona?: boolean;
};

const DE_A = 60;
const ICONO = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50';
const FILA = 'flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left';
const ACCION = 'flex min-h-12 w-full items-center text-left text-sm font-semibold hover:underline';
const VACIO: Record<Pestana, string> = {
  proximos: 'No hay partidos con día puesto.',
  'sin-fecha': 'Todos los partidos tienen fecha.',
  jugados: 'Todavía no se jugó ninguno.',
};
const cuando = (p: Partido) => (p.fechaAConfirmar ? 'Sin fecha' : formatFechaPartido(p.hora ? `${p.fecha}T${p.hora}` : p.fecha));

/** Los partidos en renglones, repartidos en próximos, sin fecha y jugados. Ocupa el alto que le dejen. */
export default function ListaPartidos({ titulo, partidos, cargando = false, filtros, onLimpiar, onRefresh, gestiona, stats, conLiga = false, anfitriona = false }: Props) {
  const token = useToken();
  const { addToast } = useToast();
  const url = useFiltrosURL<'ver' | 'vista'>();
  const [abierto, setAbierto] = useState<Abierto>(null);
  const [filtrando, setFiltrando] = useState(false);
  const [variosAbierto, setVariosAbierto] = useState(false);
  const [hasta, setHasta] = useState(DE_A);
  const ahora = useMemo(() => new Date(), [partidos]); // eslint-disable-line react-hooks/exhaustive-deps -- se actualiza con la lista
  const reparto = useMemo(() => repartir(partidos, ahora, conLiga), [partidos, ahora, conLiga]);

  const pestanas: { id: Pestana; label: string }[] = [
    { id: 'proximos', label: `Próximos (${reparto.proximos.length})` },
    { id: 'sin-fecha', label: `Sin fecha (${reparto['sin-fecha'].length})` },
    { id: 'jugados', label: `Jugados (${reparto.jugados.length})` },
  ];
  // Sin elegir, la primera que tenga algo.
  const ver = pestanas.find((t) => t.id === url.get('ver'))?.id ?? pestanas.find((t) => reparto[t.id].length)?.id ?? 'proximos';
  const calendario = url.get('vista') === 'calendario';
  const propios = partidos.filter(gestiona);
  const activos = filtros.filter((f) => f.valor);
  const elegidos = activos.map((f) => f.opciones.find((o) => o.id === f.valor)?.nombre).filter(Boolean).join(', ');

  const cerrar = () => setAbierto(null);
  const cerrarYTraer = () => { setAbierto(null); onRefresh(); };
  const pasarA = (que: NonNullable<Abierto>['que'], partido: Partido) => () => setAbierto({ que, partido });
  const conRivales = (p: Partido) => !!p.localNombre && !!p.visitanteNombre;
  /** Con una sola cosa para hacer no hace falta el menú. */
  const alTocar = (p: Partido) => (gestiona(p) ? pasarA('menu', p) : stats(p) ? pasarA('estadisticas', p) : null);

  const fila = (p: Partido) => {
    const tocar = alTocar(p);
    const marcador = p.estado === 'finalizado' || p.estado === 'en_juego' || !!p.resultado;
    const atrasado = faltaCargar(p, ahora);
    const cargable = atrasado && gestiona(p) && conRivales(p);
    const detalle = [conLiga && ver !== 'sin-fecha' && p.competencia?.nombre, ver !== 'sin-fecha' && p.fechaLiga, !p.fechaLiga && p.etapa?.replace(/_/g, ' '), p.escenario, ver === 'sin-fecha' && p.estado === 'suspendido' && `era el ${cuando(p)}`].filter(Boolean).join(' · ');
    const contenido = (
      <>
        {ver !== 'sin-fecha' && p.hora && !p.fechaAConfirmar && <span className="w-10 shrink-0 text-sm font-bold tabular-nums text-slate-900">{p.hora}</span>}
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold text-slate-900">
            {marcador ? rivales(p).replace(' vs ', ` ${p.marcadorLocal ?? 0} - ${p.marcadorVisitante ?? 0} `) : rivales(p)}
          </span>
          {detalle && <span className="line-clamp-2 break-words text-xs text-slate-600">{detalle}</span>}
        </span>
        {p.estado === 'cancelado' && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Cancelado</span>}
        {atrasado && !cargable && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Sin resultado</span>}
        {tocar && !cargable && <ChevronRightIcon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />}
      </>
    );
    return (
      <li key={p.id} className="flex items-center">
        {tocar
          ? <button type="button" onClick={tocar} className={`${FILA} hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500`}>{contenido}</button>
          : <div className={FILA}>{contenido}</div>}
        {cargable && <button type="button" onClick={pasarA('resultado', p)} aria-label={`Cargar resultado de ${rivales(p)}`} className="min-h-11 shrink-0 px-3 text-sm font-semibold text-brand-700 hover:underline">Cargar</button>}
      </li>
    );
  };

  const p = abierto?.partido;
  return (
    <div className="relative min-h-[20rem] flex-1">
      <div className="absolute inset-0 flex flex-col gap-3">
        <div className="flex shrink-0 items-center gap-2">
          <div className="min-w-0 flex-1">{titulo ?? <p className="line-clamp-2 break-words text-sm text-slate-600">{elegidos || 'Todos los partidos'}</p>}</div>
          {filtros.length > 0 && (
            <button type="button" onClick={() => setFiltrando(true)} className={`${BTN_SEC} gap-1.5 px-3 ${activos.length ? 'border-brand-600 text-brand-700' : ''}`}>
              <FunnelIcon className="h-5 w-5" aria-hidden="true" />{activos.length ? `Filtros (${activos.length})` : 'Filtrar'}
            </button>
          )}
          {propios.length > 1 && <button type="button" aria-label="Editar varios partidos" title="Editar varios partidos" onClick={() => setVariosAbierto(true)} className={ICONO}><PencilSquareIcon className="h-5 w-5" aria-hidden="true" /></button>}
          {/* En el celular los días no entran: la lista ya va día por día. */}
          <span className={calendario ? '' : 'hidden sm:block'}>
            <button type="button" aria-label={calendario ? 'Ver en lista' : 'Ver en calendario'} title={calendario ? 'Ver en lista' : 'Ver en calendario'} onClick={() => url.set({ vista: calendario ? null : 'calendario' })} className={ICONO}>
              {calendario ? <ListBulletIcon className="h-5 w-5" aria-hidden="true" /> : <CalendarDaysIcon className="h-5 w-5" aria-hidden="true" />}
            </button>
          </span>
        </div>
        {titulo && elegidos && <p className="shrink-0 truncate text-sm text-slate-600">{elegidos}</p>}

        {!calendario && (
          <Tabs
            aria-label="Qué partidos ver" variante="segmentado" fullWidth value={ver} items={pestanas}
            onChange={(v) => { setHasta(DE_A); url.set({ ver: v }); }} className="shrink-0 [&>button]:min-h-11 [&>button]:px-1"
          />
        )}

        {/* Lo único que se desplaza. */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {cargando && !partidos.length ? (
            <div role="status" className="h-full animate-pulse rounded-xl bg-slate-200"><span className="sr-only">Cargando partidos…</span></div>
          ) : calendario ? (
            <CalendarioPartidos partidos={partidos.filter((x) => !x.fechaAConfirmar)} onSeleccionar={(id) => { const x = partidos.find((y) => y.id === id); if (x) alTocar(x)?.(); }} />
          ) : !reparto[ver].length ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600">{activos.length ? 'No hay partidos acá con ese filtro.' : VACIO[ver]}</p>
          ) : (
            <div className="space-y-4">
              {reparto.grupos(ver, hasta).map((g) => (
                <section key={`${g.titulo}-${g.partidos[0].id}`}>
                  <h2 className="mb-1.5 text-sm font-semibold text-slate-700">{g.titulo}</h2>
                  <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">{g.partidos.map(fila)}</ul>
                </section>
              ))}
              {reparto[ver].length > hasta && <button type="button" onClick={() => setHasta((n) => n + DE_A)} className={`${BTN_SEC} w-full`}>Ver más</button>}
            </div>
          )}
        </div>

        {!calendario && ver === 'sin-fecha' && !anfitriona && reparto['sin-fecha'].some(gestiona) && <Link to="/jornadas" className={`${BTN_SEC} shrink-0 sm:self-start`}>Programarlos en una jornada</Link>}
      </div>

      {filtrando && <FiltrosPartidos filtros={filtros} onLimpiar={onLimpiar} onCerrar={() => setFiltrando(false)} />}

      {abierto?.que === 'menu' && p && (
        <ModalBase isOpen onClose={cerrar} title={rivales(p)} size="sm" bodyClassName="p-4 sm:p-5">
          <p className="break-words text-sm text-slate-600">{[p.competencia?.nombre, p.fechaLiga, cuando(p), p.escenario].filter(Boolean).join(' · ')}</p>
          <div className="mt-2 divide-y divide-slate-100 text-slate-900">
            {faltaResultado(p) && conRivales(p) && <button type="button" className={ACCION} onClick={pasarA('resultado', p)}>Cargar resultado</button>}
            {!faltaResultado(p) && <button type="button" className={ACCION} onClick={pasarA('estadisticas', p)}>Resultado y estadísticas</button>}
            <button type="button" className={ACCION} onClick={pasarA('datos', p)}>Día, sede y datos</button>
            {faltaResultado(p) && <button type="button" className={ACCION} onClick={pasarA('arbitros', p)}>Árbitros</button>}
            <button type="button" className={ACCION} onClick={pasarA('alineacion', p)}>Alineación</button>
          </div>
        </ModalBase>
      )}
      {abierto?.que === 'resultado' && p && (
        <ModalCargarResultado
          partido={p} onClose={cerrar} onEstadisticas={pasarA('estadisticas', p)}
          onGuardado={() => { addToast({ type: 'success', title: 'Resultado guardado' }); cerrarYTraer(); }}
        />
      )}
      {abierto?.que === 'estadisticas' && p && <ModalPartidoAdmin partidoId={p.id} token={token ?? ''} onClose={cerrarYTraer} onPartidoEliminado={cerrarYTraer} />}
      <ModalAlineacionPartido partidoId={abierto?.que === 'alineacion' && p ? p.id : ''} isOpen={abierto?.que === 'alineacion'} onClose={cerrar} onSaved={cerrarYTraer} />
      <ModalInformacionPartido partidoId={abierto?.que === 'datos' && p ? p.id : null} anfitriona={anfitriona} isOpen={abierto?.que === 'datos'} onClose={cerrarYTraer} />
      {abierto?.que === 'arbitros' && p && (
        <CuerpoArbitralModal
          isOpen partido={p} partidosDeLaFase={partidos.filter((x) => x.faseId === p.faseId)} faseId={p.faseId}
          onClose={cerrarYTraer} onOtrosAccesos={pasarA('accesos', p)}
        />
      )}
      <GestionPlanillerosModal
        isOpen={abierto?.que === 'accesos'} partidoId={abierto?.que === 'accesos' ? p?.id : undefined} faseId={p?.faseId} fechaPartido={p?.fecha} onClose={cerrar}
      />
      <ModalBulkEditFechasPartidos
        isOpen={variosAbierto} anfitriona={anfitriona} partidos={propios} onClose={() => setVariosAbierto(false)} onUpdated={() => { setVariosAbierto(false); onRefresh(); }}
      />
    </div>
  );
}
