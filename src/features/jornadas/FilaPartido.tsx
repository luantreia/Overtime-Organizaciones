import { BTN_PRI, BTN_SEC } from './estilos';
import { planilla } from './PartidoModal';
import { categoriaYFecha, horaDe, titulo, type Choque, type Fila } from './programa';

type Props = {
  fila: Fila;
  choques: Choque[];
  sucio: boolean;
  esElDia: boolean;
  /** Ya debería haber terminado. */
  paso: boolean;
  onAbrir: () => void;
  onResultado: () => void;
};

const VERDE = 'bg-emerald-100 text-emerald-800';
const AMBAR = 'bg-amber-100 text-amber-900';
const GRIS = 'bg-slate-100 text-slate-700';

/** Lo que más importa saber de este partido ahora. */
function situacion({ fila: { partido: p }, esElDia, paso }: Props): [string, string] {
  if (p.estado === 'en_juego') return ['En juego', 'bg-brand-100 text-brand-800'];
  if (p.estado === 'finalizado') return ['Terminado', VERDE];
  if (p.estado === 'suspendido') return ['Suspendido', AMBAR];
  if (p.estado === 'cancelado') return ['Cancelado', GRIS];
  if (esElDia && paso) return ['Sin resultado', AMBAR];
  if (!p.personas.some((x) => x.rol === 'arbitro')) return ['Sin árbitro', AMBAR];
  return p.arbitran.some((e) => e.anotados < e.pide) ? ['Faltan puestos', AMBAR] : ['Con árbitros', VERDE];
}

/** Un partido en un renglón. Al tocarlo se abre todo lo demás. */
export default function FilaPartido(props: Props) {
  const { fila, choques, sucio, esElDia, paso, onAbrir, onResultado } = props;
  const p = fila.partido;
  const [texto, color] = situacion(props);
  const graves = choques.filter((c) => c.grave);
  const aMostrar = graves[0] ?? choques[0];
  const resto = choques.length - 1;
  const jugado = p.estado === 'finalizado';
  const sigueEnPie = p.estado === 'programado' || p.estado === 'en_juego';
  return (
    <li className="[&:not(:first-child)]:border-t [&:not(:first-child)]:border-slate-200">
      <button type="button" onClick={onAbrir} className="flex min-h-[4.25rem] w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500">
        <span className="w-11 shrink-0 text-sm font-bold tabular-nums text-slate-900">{horaDe(fila.minuto)}</span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold text-slate-900">
            {jugado ? `${p.local?.nombre ?? 'Por definir'} ${p.marcador[0]} - ${p.marcador[1]} ${p.visitante?.nombre ?? 'Por definir'}` : titulo(p)}
          </span>
          <span className="block break-words text-xs text-slate-600">{[fila.cancha, categoriaYFecha(p)].filter(Boolean).join(' · ')}</span>
          {aMostrar && sigueEnPie && (
            <span className={`block break-words text-xs font-medium ${aMostrar.grave ? 'text-rose-700' : 'text-amber-800'}`}>
              {aMostrar.texto}{resto > 0 && ` y ${resto} ${resto === 1 ? 'aviso' : 'avisos'} más`}
            </span>
          )}
        </span>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${color}`}>{texto}</span>
      </button>
      {esElDia && p.propio && (p.estado === 'en_juego' || (p.estado === 'programado' && paso)) && (
        <div className="flex px-3 pb-3">
          {p.estado === 'en_juego'
            ? <a href={planilla(p)} target="_blank" rel="noopener noreferrer" aria-label={`Abrir planilla de ${titulo(p)}`} className={`${BTN_SEC} w-full`}>Abrir planilla</a>
            : <button type="button" disabled={sucio} aria-label={`Cargar resultado de ${titulo(p)}`} onClick={onResultado} className={`${BTN_PRI} w-full`}>Cargar resultado</button>}
        </div>
      )}
    </li>
  );
}
