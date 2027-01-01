import { useEffect, useRef } from 'react';
import type { BackendCompetencia } from '../services/competenciasService';
import { agrupar, esLod } from '../agrupar';
import type { DatosAlta } from '../services/altaGuiadaService';
import { Fichas, Opcion, Puerta, Recorrido, campo } from './piezas';
import CamposReglas from '../movimientos/CamposReglas';
import { efecto, noAlcanzan, resumenReglas } from '../movimientos/reglas';
import {
  armaFixture, avisoSinDefinir, avisoZonasVacias, conCantidadDeZonas, conForma, conFormato, etiquetaZona, fixturePosible, formaDe, preguntaClasificados, recorrido, reglasDe, tamanos, tipoInicial,
  type Borrador, type Forma, type FormatoLiga,
} from './reglas';

type Props = { b: Borrador; datos: DatosAlta | null; organizacion: string; onChange: (b: Borrador) => void };

export const tituloLiga = (c: { nombre?: string; modalidad?: string; categoria?: string }) =>
  c.nombre || [c.modalidad, c.categoria].filter(Boolean).join(' ') || 'Liga sin nombre';

export function PasoQue({ b, ligas, puedeCrear, cargando, error, onElegir, onEdicion, onLod, onReintentar }: {
  b: Borrador; ligas: BackendCompetencia[]; puedeCrear: boolean; cargando: boolean; error: boolean;
  onElegir: (ligaId: string) => void; onReintentar: () => void;
  /** Una competencia con varias categorías, o una nueva (null). */
  onEdicion: (certamenId: string | null) => void;
  onLod: () => void;
}) {
  // Una LoD no se arma otra vez: sigue sola, cuarto a cuarto.
  const opciones = agrupar(ligas).filter((g) => !esLod(g));
  return (
    <div className="space-y-4">
      {cargando ? <p className="text-sm text-slate-600">Buscando tus ligas…</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-slate-700">
          No pudimos traer tus ligas.{' '}
          <button type="button" onClick={onReintentar} className="min-h-[2.75rem] font-semibold text-brand-700 underline">Reintentar</button>
        </p>
      ) : null}
      {puedeCrear ? (
        <section aria-labelledby="alta-nueva">
          <h2 id="alta-nueva" className="mb-2 text-sm font-semibold text-slate-900">Crear una nueva</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Puerta titulo="Competencia con equipos" onClick={() => onEdicion(null)}>
              Una liga o un torneo. Se anotan equipos, hay tabla o playoffs y sale un campeón.
            </Puerta>
            <Puerta titulo="LoD" onClick={onLod}>
              Partidos abiertos. Va cada jugador por su cuenta, los equipos se arman en el día y hay ranking de jugadores.
            </Puerta>
          </div>
        </section>
      ) : null}
      {opciones.length ? (
        <section aria-labelledby="alta-otra">
          <h2 id="alta-otra" className="mb-2 text-sm font-semibold text-slate-900">Repetir una que ya tenés</h2>
          <div className="grid gap-2 md:grid-cols-2">
            {opciones.map((o) => (o.esGrupo
              ? <Opcion key={o.id} titulo={o.nombre} elegida={false} onClick={() => onEdicion(o.id)}>{o.categorias.length} categorías, todas juntas</Opcion>
              : <Opcion key={o.id} titulo={tituloLiga(o.categorias[0])} elegida={b.ligaId === o.id} onClick={() => onElegir(o.id)} />))}
          </div>
        </section>
      ) : null}
      {!cargando && !error && !ligas.length && !puedeCrear ? (
        <p className="text-sm text-slate-600">No tenés permiso para armar ligas en esta organización. Pedíselo a un admin.</p>
      ) : null}
    </div>
  );
}

export function PasoCuando({ valor, onChange }: { valor: Borrador['temporada']; onChange: (t: Borrador['temporada']) => void }) {
  const temporada = (cambio: Partial<Borrador['temporada']>) => onChange({ ...valor, ...cambio });
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="alta-temporada" className="text-sm font-semibold text-slate-900">Nombre de la temporada</label>
        <p className="text-xs text-slate-600">Casi siempre alcanza con el año.</p>
        <input id="alta-temporada" className={`${campo} mt-1.5 sm:max-w-xs`} maxLength={60} value={valor.nombre} onChange={(e) => temporada({ nombre: e.target.value })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="alta-inicio" className="text-sm font-semibold text-slate-900">Empieza</label>
          <p className="text-xs text-slate-600">Si no sabés el día justo, poné uno aproximado.</p>
          <input id="alta-inicio" type="date" className={`${campo} mt-1.5`} value={valor.fechaInicio} onChange={(e) => temporada({ fechaInicio: e.target.value })} />
        </div>
        <div>
          <label htmlFor="alta-fin" className="text-sm font-semibold text-slate-900">Termina (opcional)</label>
          <p className="text-xs text-slate-600">Lo podés completar más adelante.</p>
          <input id="alta-fin" type="date" min={valor.fechaInicio || undefined} className={`${campo} mt-1.5`} value={valor.fechaFin} onChange={(e) => temporada({ fechaFin: e.target.value })} />
        </div>
      </div>
    </div>
  );
}

const FORMAS: { valor: Forma; titulo: string; detalle: string }[] = [
  { valor: 'juntos', titulo: 'Todos contra todos', detalle: 'Una sola tabla: cada equipo juega con todos los demás.' },
  { valor: 'grupos', titulo: 'En grupos', detalle: 'Cada uno juega con los de su grupo, y los mejores pasan a playoffs.' },
  { valor: 'divisiones', titulo: 'En divisiones', detalle: 'A, B, C… según el nivel. Cada división tiene su tabla y su campeón.' },
  { valor: 'cruces', titulo: 'Directo a playoffs', detalle: 'El que pierde queda afuera. Los cruces se sortean.' },
];
export const nombreFormato = (b: Borrador, datos: DatosAlta | null) => {
  if (b.formato === 'repetir') return `Igual que en ${datos?.anterior?.nombre}`;
  const titulo = { juntos: 'Todos contra todos', grupos: 'Grupos', divisiones: 'Divisiones', cruces: 'Directo a playoffs' };
  const forma = formaDe(b);
  return forma ? titulo[forma] + (preguntaClasificados(b, datos) ? ' y playoffs' : '') : '';
};

export function PasoComo({ b, datos, onChange, recomendada }: Props & { recomendada?: Forma }) {
  const anterior = datos?.anterior;
  const forma = formaDe(b);
  const porGrupo = tipoInicial(b, datos) === 'grupo';
  const base = porGrupo ? [1, 2, 4] : [2, 4, 8];
  const numeros = typeof b.clasifican === 'number' && b.clasifican > 0 && !base.includes(b.clasifican) ? [...base, b.clasifican].sort((x, y) => x - y) : base;
  // Al tocar una opción aparecen abajo otras preguntas: en el celular quedarían fuera de la vista.
  const preguntas = useRef<HTMLDivElement>(null);
  const tocado = useRef(false);
  const eleccion = b.formato === 'repetir' ? 'repetir' : forma;
  useEffect(() => {
    if (tocado.current) preguntas.current?.scrollIntoView?.({ block: 'nearest' });
  }, [eleccion]);
  const elegir = (nuevo: Forma | 'repetir') => {
    if (nuevo === eleccion) return;
    tocado.current = true;
    onChange(nuevo === 'repetir' ? conFormato(b, datos, 'repetir') : conForma(b, datos, nuevo));
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-2 md:grid-cols-2">
        {anterior ? (
          <div className="md:col-span-2">
            <Opcion titulo={`Igual que en ${anterior.nombre}`} elegida={b.formato === 'repetir'} onClick={() => elegir('repetir')}>
              {anterior.fases.map((f) => f.nombre).join(' → ')}
            </Opcion>
          </div>
        ) : null}
        {FORMAS.map((f) => (
          <Opcion key={f.valor} elegida={forma === f.valor} onClick={() => elegir(f.valor)}
            titulo={<>{f.titulo}{f.valor === recomendada ? <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Recomendado</span> : null}</>}>
            {f.detalle}
          </Opcion>
        ))}
      </div>
      {b.formato ? (
        <div ref={preguntas} className="space-y-4">
          {forma === 'juntos' ? (
            <Fichas<FormatoLiga>
              titulo="¿Hay playoffs al final?"
              valor={b.formato as FormatoLiga}
              onChange={(f) => onChange(conFormato(b, datos, f))}
              opciones={[{ valor: 'liga_playoff', texto: 'Sí' }, { valor: 'liga', texto: 'No, gana el primero' }]}
            />
          ) : null}
          {forma === 'divisiones' || forma === 'grupos' ? (
            <Fichas titulo={porGrupo ? '¿Cuántos grupos?' : '¿Cuántas divisiones?'} valor={b.zonas.length} onChange={(n) => onChange(conCantidadDeZonas(b, datos, n))}
              opciones={[2, 3, 4].map((n) => ({ valor: n, texto: String(n) }))} />
          ) : null}
          {forma === 'divisiones' ? (
            <>
              <Fichas<1 | 2> titulo="¿Cuántos torneos hay en el año?" valor={reglasDe(b).torneos} onChange={(torneos) => onChange({ ...b, torneos })}
                opciones={[{ valor: 1, texto: 'Uno solo' }, { valor: 2, texto: 'Apertura y Clausura' }]} />
              <section aria-labelledby="alta-ascensos" className="space-y-3">
                <div>
                  <h2 id="alta-ascensos" className="text-sm font-semibold text-slate-900">Ascensos y descensos</h2>
                  <p className="text-xs text-slate-600">{reglasDe(b).torneos === 2 ? 'Al terminar cada torneo. Después podés poner reglas distintas en cada uno.' : 'Al terminar el torneo.'}</p>
                </div>
                <CamposReglas reglas={reglasDe(b).movimientos} divisiones={tamanos(b)} onChange={(movimientos) => onChange({ ...b, movimientos })} />
              </section>
            </>
          ) : null}
          {preguntaClasificados(b, datos) ? (
            <Fichas<number | 'todos'>
              titulo={porGrupo ? '¿Cuántos pasan de cada grupo?' : '¿Cuántos pasan a los playoffs?'}
              valor={b.clasifican}
              onChange={(clasifican) => onChange({ ...b, clasifican })}
              opciones={[
                ...numeros.map((n) => ({ valor: n, texto: String(n) })),
                { valor: 'todos' as const, texto: 'Todos' },
                ...(b.formato === 'repetir' ? [{ valor: 0, texto: 'Lo decido después' }] : []),
              ]}
            />
          ) : null}
          {forma ? <Recorrido etapas={recorrido(b, datos)} /> : null}
        </div>
      ) : null}
    </div>
  );
}

const dia = (iso: string) => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${iso}T00:00:00`));
const equiposTexto = (n: number) => `${n} ${n === 1 ? 'equipo' : 'equipos'}`;

export function PasoRevisar({ b, datos, organizacion, onChange }: Props) {
  const directos = b.equipos.filter((e) => e.directo).length;
  const invitados = b.equipos.length - directos;
  const { partidos, motivo } = fixturePosible(b, datos);
  const tipo = tipoInicial(b, datos);
  const reglas = formaDe(b) === 'divisiones' ? reglasDe(b) : null;
  const avisos = [avisoZonasVacias(b, datos), avisoSinDefinir(b, datos), reglas && noAlcanzan(reglas.movimientos, tamanos(b))].filter(Boolean);
  const filas: [string, string][] = [
    ['Liga', datos ? tituloLiga(datos.competencia) : b.nueva.nombre ?? ''],
    ['Temporada', `${b.temporada.nombre.trim()}, desde el ${dia(b.temporada.fechaInicio)}`],
    ['Formato', nombreFormato(b, datos)],
    ...(preguntaClasificados(b, datos)
      ? [['Pasan a playoffs', b.clasifican === 0 ? 'A decidir' : b.clasifican === 'todos' ? 'Todos' : `${b.clasifican}${tipo === 'grupo' ? ' por grupo' : ''}`] as [string, string]]
      : []),
    ['Equipos', b.equipos.length
      ? [directos && `${equiposTexto(directos)} ${directos === 1 ? 'entra' : 'entran'} directo`, invitados && `${equiposTexto(invitados)} con invitación`].filter(Boolean).join(' y ')
      : 'Ninguno por ahora'],
    ...(b.zonas.length > 1 ? [[tipo === 'grupo' ? 'Grupos' : 'Divisiones', b.zonas.map((z) => `${etiquetaZona(z, tipo)}: ${b.equipos.filter((e) => e.zona === z).length}`).join(' · ')] as [string, string]] : []),
    ...(reglas ? [
      ['Torneos', reglas.torneos === 2 ? 'Apertura y Clausura' : 'Uno en el año'],
      ['Ascensos', `${resumenReglas(reglas.movimientos)}. ${efecto(reglas.movimientos, tamanos(b))}`],
    ] as [string, string][] : []),
  ];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4">
        {filas.map(([k, v]) => (
          <div key={k} className="flex gap-3 py-2">
            <dt className="w-24 shrink-0 text-xs leading-5 text-slate-600">{k}</dt>
            <dd className="min-w-0 text-sm font-semibold text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-3">
        {avisos.map((a) => <p key={a} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{a}</p>)}
        {motivo ? (
          <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">{motivo}</p>
        ) : (
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-slate-900">¿Armamos los partidos ahora?</legend>
            <div className="space-y-2">
              <Opcion titulo={`Sí, ${partidos} ${partidos === 1 ? 'partido' : 'partidos'}`} elegida={armaFixture(b, datos)} onClick={() => onChange({ ...b, fixture: true })}>
                {invitados ? 'Sin los invitados que todavía no aceptaron.' : 'Quedan con fecha a confirmar: el día y la sede se ponen después.'}
              </Opcion>
              <Opcion titulo="No, más adelante" elegida={!armaFixture(b, datos)} onClick={() => onChange({ ...b, fixture: false })}>
                {invitados ? 'Conviene esperar a que acepten, así juegan todos.' : 'Se arman desde la liga con un botón.'}
              </Opcion>
            </div>
          </fieldset>
        )}
        {b.equipos.length ? <p className="text-xs text-slate-600">Al crear la liga, les avisamos a los equipos.</p> : null}
      </div>
    </div>
  );
}
