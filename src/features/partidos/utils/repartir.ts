/** En qué pestaña y bajo qué título va cada partido. Sin pantalla. */
import type { Partido } from '../../../types';
import { cuandoSeJuega, porMomento } from './cuandoSeJuega';

export type Pestana = 'proximos' | 'sin-fecha' | 'jugados';
export type Grupo = { titulo: string; partidos: Partido[] };

/** Los suspendidos esperan un día nuevo, igual que los que nunca tuvieron. */
export const pestanaDe = (p: Partido): Pestana => {
  if (p.estado === 'finalizado' || p.estado === 'cancelado') return 'jugados';
  if (p.estado === 'suspendido' || (p.estado === 'programado' && p.fechaAConfirmar)) return 'sin-fecha';
  return 'proximos';
};

const tituloDelDia = (p: Partido, ahora: Date): string => {
  const cuando = p.fechaAConfirmar ? null : cuandoSeJuega(p);
  if (!cuando) return 'Sin día cargado';
  const texto = cuando.toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long', ...(cuando.getFullYear() === ahora.getFullYear() ? {} : { year: 'numeric' }),
  });
  return cuando.toDateString() === ahora.toDateString() ? `Hoy, ${texto}` : texto.charAt(0).toUpperCase() + texto.slice(1);
};
const numero = (p: Partido) => Number(p.fechaLiga?.match(/\d+/)?.[0] ?? Infinity);

/** `conLiga`: hay partidos de varias competencias mezclados y la «Fecha 2» de cada una es distinta. */
export function repartir(partidos: Partido[], ahora: Date, conLiga: boolean): Record<Pestana, Partido[]> & { grupos: (cual: Pestana, hasta: number) => Grupo[] } {
  const de = (cual: Pestana) => partidos.filter((p) => pestanaDe(p) === cual);
  const enJuego = (p: Partido) => p.estado === 'en_juego';
  const liga = (p: Partido) => p.competencia?.nombre ?? '';
  const listas = {
    proximos: de('proximos').sort((a, b) => Number(enJuego(b)) - Number(enJuego(a)) || porMomento(a, b)),
    'sin-fecha': de('sin-fecha').sort((a, b) => Number(b.estado === 'suspendido') - Number(a.estado === 'suspendido')
      || (conLiga ? liga(a).localeCompare(liga(b), 'es') : 0) || (numero(a) === numero(b) ? 0 : numero(a) - numero(b))),
    jugados: de('jugados').sort((a, b) => Number(!!a.fechaAConfirmar) - Number(!!b.fechaAConfirmar) || porMomento(b, a)),
  };
  const titulo = (cual: Pestana, p: Partido) => {
    if (cual === 'proximos' && enJuego(p)) return 'Jugándose ahora';
    if (cual !== 'sin-fecha') return tituloDelDia(p, ahora);
    if (p.estado === 'suspendido') return 'Suspendidos';
    return [conLiga && liga(p), p.fechaLiga].filter(Boolean).join(', ') || 'Por programar';
  };
  return {
    ...listas,
    grupos: (cual, hasta) => listas[cual].slice(0, hasta).reduce<Grupo[]>((acc, p) => {
      const t = titulo(cual, p);
      if (acc[acc.length - 1]?.titulo === t) acc[acc.length - 1].partidos.push(p);
      else acc.push({ titulo: t, partidos: [p] });
      return acc;
    }, []),
  };
}
