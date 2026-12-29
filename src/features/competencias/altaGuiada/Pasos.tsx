import { useEffect, useRef } from 'react';
import type { BackendCompetencia } from '../services/competenciasService';
import type { DatosAlta } from '../services/altaGuiadaService';
import { Fichas, Opcion, campo } from './piezas';
import {
  armaFixture, conFormato, etiquetaZona, fixturePosible, nombreLiga, preguntaClasificados, tipoInicial,
  type Borrador, type FormatoLiga,
} from './reglas';

type Props = { b: Borrador; datos: DatosAlta | null; organizacion: string; onChange: (b: Borrador) => void };

export const tituloLiga = (c: { nombre?: string; modalidad?: string; categoria?: string }) =>
  c.nombre || [c.modalidad, c.categoria].filter(Boolean).join(' ') || 'Liga sin nombre';

export function PasoQue({ b, ligas, puedeCrear, cargando, error, onElegir, onReintentar }: {
  b: Borrador; ligas: BackendCompetencia[]; puedeCrear: boolean; cargando: boolean; error: boolean;
  onElegir: (ligaId: string | null) => void; onReintentar: () => void;
}) {
  return (
    <div className="space-y-4">
      {cargando ? <p className="text-sm text-slate-600">Buscando tus ligas…</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-slate-700">
          No pudimos traer tus ligas.{' '}
          <button type="button" onClick={onReintentar} className="min-h-[2.75rem] font-semibold text-brand-700 underline">Reintentar</button>
        </p>
      ) : null}
      {ligas.length ? (
        <section aria-labelledby="alta-otra">
          <h2 id="alta-otra" className="mb-2 text-sm font-semibold text-slate-900">Otra temporada de una liga que ya tenés</h2>
          <div className="grid gap-2 md:grid-cols-2">
            {ligas.map((c) => (
              <Opcion key={c._id} titulo={tituloLiga(c)} elegida={b.ligaId === c._id} onClick={() => onElegir(c._id)} />
            ))}
          </div>
        </section>
      ) : null}
      {puedeCrear ? (
        <section aria-labelledby="alta-nueva">
          <h2 id="alta-nueva" className="mb-2 text-sm font-semibold text-slate-900">Algo que nunca se jugó</h2>
          <Opcion titulo="Una liga o torneo nuevo" elegida={b.ligaId === null} onClick={() => onElegir(null)}>
            Arranca de cero: nombre, formato y equipos.
          </Opcion>
        </section>
      ) : null}
      {!cargando && !error && !ligas.length && !puedeCrear ? (
        <p className="text-sm text-slate-600">No tenés permiso para armar ligas en esta organización. Pedíselo a un admin.</p>
      ) : null}
    </div>
  );
}

export function PasoLiga({ b, organizacion, onChange }: Props) {
  const nueva = (cambio: Partial<Borrador['nueva']>) => onChange({ ...b, nueva: { ...b.nueva, ...cambio } });
  return (
    <div className="space-y-4">
      <Fichas titulo="¿Qué es?" valor={b.nueva.tipo} onChange={(tipo) => nueva({ tipo })}
        opciones={[{ valor: 'liga', texto: 'Liga' }, { valor: 'torneo', texto: 'Torneo' }]} />
      <Fichas titulo="¿Con qué pelota?" valor={b.nueva.modalidad} onChange={(modalidad) => nueva({ modalidad })}
        opciones={[{ valor: 'Foam', texto: 'Foam' }, { valor: 'Cloth', texto: 'Cloth' }]} />
      <Fichas titulo="¿Quiénes juegan?" valor={b.nueva.categoria} onChange={(categoria) => nueva({ categoria })}
        opciones={(['Mixto', 'Masculino', 'Femenino', 'Libre'] as const).map((c) => ({ valor: c, texto: c }))} />
      <div>
        <label htmlFor="alta-nombre" className="text-sm font-semibold text-slate-900">Nombre</label>
        <p className="text-xs text-slate-600">Sin el año: el año va en la temporada.</p>
        <input id="alta-nombre" className={`${campo} mt-1.5`} maxLength={120} value={b.nueva.nombre ?? nombreLiga(b, organizacion)}
          onChange={(e) => nueva({ nombre: e.target.value })} />
      </div>
    </div>
  );
}

export function PasoCuando({ b, onChange }: Props) {
  const temporada = (cambio: Partial<Borrador['temporada']>) => onChange({ ...b, temporada: { ...b.temporada, ...cambio } });
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="alta-temporada" className="text-sm font-semibold text-slate-900">Nombre de la temporada</label>
        <p className="text-xs text-slate-600">Casi siempre alcanza con el año.</p>
        <input id="alta-temporada" className={`${campo} mt-1.5 sm:max-w-xs`} maxLength={60} value={b.temporada.nombre} onChange={(e) => temporada({ nombre: e.target.value })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="alta-inicio" className="text-sm font-semibold text-slate-900">Empieza</label>
          <p className="text-xs text-slate-600">Si no sabés el día justo, poné uno aproximado.</p>
          <input id="alta-inicio" type="date" className={`${campo} mt-1.5`} value={b.temporada.fechaInicio} onChange={(e) => temporada({ fechaInicio: e.target.value })} />
        </div>
        <div>
          <label htmlFor="alta-fin" className="text-sm font-semibold text-slate-900">Termina (opcional)</label>
          <p className="text-xs text-slate-600">Lo podés completar más adelante.</p>
          <input id="alta-fin" type="date" min={b.temporada.fechaInicio || undefined} className={`${campo} mt-1.5`} value={b.temporada.fechaFin} onChange={(e) => temporada({ fechaFin: e.target.value })} />
        </div>
      </div>
    </div>
  );
}

const FORMATOS: { valor: FormatoLiga; titulo: string; detalle: string }[] = [
  { valor: 'liga_playoff', titulo: 'Liga y playoffs', detalle: 'Todos contra todos, y los mejores van a los cruces.' },
  { valor: 'liga', titulo: 'Sólo liga', detalle: 'Todos contra todos. Gana el primero de la tabla.' },
  { valor: 'grupos_playoff', titulo: 'Grupos y playoffs', detalle: 'Se juega por grupos, y los mejores de cada uno van a los cruces.' },
  { valor: 'eliminacion', titulo: 'Eliminación directa', detalle: 'El que pierde queda afuera. Los cruces se sortean.' },
];
export const nombreFormato = (b: Borrador, datos: DatosAlta | null) =>
  b.formato === 'repetir' ? `Igual que en ${datos?.anterior?.nombre}` : FORMATOS.find((f) => f.valor === b.formato)?.titulo ?? '';

export function PasoComo({ b, datos, onChange }: Props) {
  const anterior = datos?.anterior;
  const porGrupo = tipoInicial(b, datos) === 'grupo';
  const base = porGrupo ? [1, 2, 4] : [2, 4, 8];
  const numeros = typeof b.clasifican === 'number' && b.clasifican > 0 && !base.includes(b.clasifican) ? [...base, b.clasifican].sort((x, y) => x - y) : base;
  // Al tocar un formato aparece abajo otra pregunta: en el celular quedaría fuera de la vista.
  const pregunta = useRef<HTMLDivElement>(null);
  const tocado = useRef(false);
  useEffect(() => {
    if (tocado.current) pregunta.current?.scrollIntoView?.({ block: 'nearest' });
  }, [b.formato]);
  const elegir = (f: NonNullable<Borrador['formato']>) => {
    if (f === b.formato) return;
    tocado.current = true;
    onChange(conFormato(b, datos, f));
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
        {FORMATOS.map((f) => (
          <Opcion key={f.valor} titulo={f.titulo} elegida={b.formato === f.valor} onClick={() => elegir(f.valor)}>{f.detalle}</Opcion>
        ))}
      </div>
      {preguntaClasificados(b, datos) ? (
        <div ref={pregunta}><Fichas<number | 'todos'>
          titulo={porGrupo ? '¿Cuántos pasan de cada grupo?' : '¿Cuántos pasan a los playoffs?'}
          valor={b.clasifican}
          onChange={(clasifican) => onChange({ ...b, clasifican })}
          opciones={[
            ...numeros.map((n) => ({ valor: n, texto: String(n) })),
            { valor: 'todos' as const, texto: 'Todos' },
            ...(b.formato === 'repetir' ? [{ valor: 0, texto: 'Lo decido después' }] : []),
          ]}
        /></div>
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
  const filas: [string, string][] = [
    ['Liga', datos ? tituloLiga(datos.competencia) : nombreLiga(b, organizacion)],
    ['Temporada', `${b.temporada.nombre.trim()}, desde el ${dia(b.temporada.fechaInicio)}`],
    ['Formato', nombreFormato(b, datos)],
    ...(preguntaClasificados(b, datos)
      ? [['Pasan a playoffs', b.clasifican === 0 ? 'A decidir' : b.clasifican === 'todos' ? 'Todos' : `${b.clasifican}${tipo === 'grupo' ? ' por grupo' : ''}`] as [string, string]]
      : []),
    ['Equipos', b.equipos.length
      ? [directos && `${equiposTexto(directos)} ${directos === 1 ? 'entra' : 'entran'} directo`, invitados && `${equiposTexto(invitados)} con invitación`].filter(Boolean).join(' y ')
      : 'Ninguno por ahora'],
    ...(b.zonas.length > 1 ? [[tipo === 'grupo' ? 'Grupos' : 'Divisiones', b.zonas.map((z) => `${etiquetaZona(z, tipo)}: ${b.equipos.filter((e) => e.zona === z).length}`).join(' · ')] as [string, string]] : []),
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
