import type { ReactNode } from 'react';
import ModalBase from '../../shared/components/ModalBase/ModalBase';
import { PARTIDO_URL } from '../../shared/utils/partidoUrl';
import { BTN_PRI, BTN_SEC, CAMPO, ETIQUETA, SELECTOR } from './estilos';
import type { Lugar, PartidoJornada } from './jornadasService';
import { canchasDe, categoriaYFecha, horaDe, nombreLugar, seMueve, titulo, type Choque, type Fila } from './programa';

type Props = {
  fila: Fila;
  lugares: Lugar[];
  choques: Choque[];
  /** Hay cambios sin guardar: los árbitros se eligen sobre lo guardado. */
  sucio: boolean;
  /** Ya es el día: se puede cargar cuánto salió. */
  esElDia: boolean;
  onHora: (hora: string) => void;
  onCancha: (cancha: string | null) => void;
  onLugar: (lugar: number) => void;
  onArbitros: () => void;
  onResultado: () => void;
  onSacar: () => void;
  onCerrar: () => void;
};

const dato = (a: ReactNode, b: ReactNode, falta = false) => (
  <div className="flex items-center justify-between gap-3 py-2 text-sm">
    <dt className="min-w-0 break-words text-slate-600">{a}</dt>
    <dd className={`text-right font-semibold ${falta ? 'text-amber-800' : 'text-slate-900'}`}>{b}</dd>
  </div>
);

export const planilla = (p: PartidoJornada) => `${PARTIDO_URL}/control?matchId=${p._id}`;

/** Todo lo de un partido de la jornada: hora, cancha, sede, árbitros y resultado. */
export default function PartidoModal({ fila, lugares, choques, sucio, esElDia, onHora, onCancha, onLugar, onArbitros, onResultado, onSacar, onCerrar }: Props) {
  const p = fila.partido;
  const mueve = seMueve(p);
  const canchas = canchasDe(lugares[fila.lugar]);
  const sueltos = p.personas.filter((x) => !x.equipo);
  const abierto = p.propio && (p.estado === 'programado' || p.estado === 'en_juego');

  return (
    <ModalBase
      isOpen
      onClose={onCerrar}
      title={titulo(p)}
      size="sm"
      bodyClassName="p-4 sm:p-5"
      contentClassName="pt-2"
      footer={
        <div className="flex items-center justify-between gap-2 pb-1">
          {mueve ? <button type="button" className="min-h-11 px-2 text-sm font-semibold text-rose-700 hover:underline" onClick={onSacar}>Sacar de la jornada</button> : <span />}
          <button type="button" className={BTN_PRI} onClick={onCerrar}>Listo</button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1 text-sm">
          <p className="text-slate-600">{categoriaYFecha(p)}{!mueve && ` · ${[horaDe(fila.minuto), nombreLugar(lugares[fila.lugar], fila.lugar), fila.cancha].filter(Boolean).join(' · ')}`}</p>
          {choques.map((c) => <p key={c.texto} className={`font-medium ${c.grave ? 'text-rose-700' : 'text-amber-800'}`}>{c.texto}</p>)}
        </div>

        {esElDia && abierto && (
          <div className="flex flex-wrap gap-2">
            <a href={planilla(p)} target="_blank" rel="noopener noreferrer" className={`${BTN_SEC} flex-1 whitespace-nowrap`}>Abrir planilla</a>
            <button type="button" className={`${BTN_SEC} flex-1 whitespace-nowrap`} disabled={sucio} onClick={onResultado}>Cargar resultado</button>
          </div>
        )}

        {mueve && (
          <div className="grid grid-cols-2 gap-3">
            <label className={ETIQUETA}>
              Horario
              <input type="time" value={horaDe(fila.minuto)} onChange={(e) => e.target.value && onHora(e.target.value)} className={`${CAMPO} mt-1 w-full`} />
            </label>
            {(canchas.length > 1 || fila.cancha) && (
              <label className={ETIQUETA}>
                Cancha
                <select value={fila.cancha ?? ''} onChange={(e) => onCancha(e.target.value || null)} className={`${SELECTOR} mt-1 w-full`}>
                  {!canchas.includes(fila.cancha) && <option value={fila.cancha ?? ''}>{fila.cancha ?? 'Sin cancha'}</option>}
                  {canchas.map((c) => <option key={c ?? ''} value={c ?? ''}>{c ?? 'Sin cancha'}</option>)}
                </select>
              </label>
            )}
            {lugares.length > 1 && (
              <label className={`${ETIQUETA} col-span-2`}>
                Sede
                <select value={fila.lugar} onChange={(e) => onLugar(Number(e.target.value))} className={`${SELECTOR} mt-1 w-full`}>
                  {lugares.map((l, i) => <option key={i} value={i}>{nombreLugar(l, i)}</option>)}
                </select>
              </label>
            )}
          </div>
        )}

        <section aria-labelledby="titulo-arbitros">
          <h3 id="titulo-arbitros" className="text-sm font-semibold text-slate-900">Árbitros</h3>
          <dl className="divide-y divide-slate-100">
            {!sueltos.some((x) => x.rol === 'arbitro') && dato('Principal', 'Falta elegir', true)}
            {sueltos.map((x) => <div key={`${x.usuarioId}-${x.rol}`}>{dato(x.puesto, x.nombre)}</div>)}
            {p.arbitran.map((e) => <div key={e._id}>{dato(e.nombre, `${e.anotados} de ${e.pide} anotados`, e.anotados < e.pide)}</div>)}
          </dl>
          {p.propio && p.estado === 'programado' && (
            <button type="button" className={`${BTN_SEC} mt-2 w-full`} onClick={onArbitros}>{sucio ? 'Guardar y elegir árbitros' : 'Elegir árbitros'}</button>
          )}
        </section>
      </div>
    </ModalBase>
  );
}
