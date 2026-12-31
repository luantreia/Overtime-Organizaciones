/** Qué hay para hacer hoy en la organización, de lo más urgente a lo que puede esperar. Sin pantalla. */
import type { Partido } from '../../../types';
import type { BackendCompetencia, BackendCompetenciaDetalleCompleto } from '../../competencias/services/competenciasService';
import type { ListaJornadas, ResumenJornada } from '../../jornadas/jornadasService';
import { cuandoSeJuega, porMomento } from '../../partidos/utils/cuandoSeJuega';
import type { ProgresoTemporada } from '../sections/ProgresoTemporadasSection';

const HORA = 3600000;
const DIA = 24 * HORA;
/** Antes de esto puede estar jugándose todavía. */
const DURA = 2 * HORA;
/** Con cuánta anticipación conviene tener los árbitros. */
const ANTICIPO = 14 * DIA;

export type Paso = { id: string; titulo: string; detalle?: string; accion: string; /** Sin `href`, se cargan los resultados ahí mismo. */ href?: string };
export type DatosCompetencia = {
  competencia: BackendCompetencia;
  detalle: Pick<BackendCompetenciaDetalleCompleto, 'temporadas'>;
  partidos: Partido[];
  /** Si no la maneja, sólo la mira: no se le pide nada. */
  gestiona: boolean;
};
type Entrada = { datos: DatosCompetencia[]; jornadas: ListaJornadas | null; solicitudes: number; ahora: Date };

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const lista = (nombres: string[]) => {
  const unicos = [...new Set(nombres)];
  return unicos.length > 2 ? `${unicos.slice(0, 2).join(', ')} y ${unicos.length - 2} más` : unicos.join(' y ');
};
const mismoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const diaDe = (j: ResumenJornada) => `Jornada del ${new Date(j.fechaInicio).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}`;
export const rivales = (p: Partido) => `${p.equipoLocal?.nombre ?? p.localNombre ?? 'Local'} vs ${p.equipoVisitante?.nombre ?? p.visitanteNombre ?? 'Visitante'}`;
const cerrado = (p: Partido) => p.estado === 'finalizado' || p.estado === 'cancelado';

/** Ya se tendría que haber jugado y nadie cargó cuánto salió. */
function faltaCargar(p: Partido, ahora: Date): boolean {
  if ((p.estado !== 'programado' && p.estado !== 'en_juego') || p.fechaAConfirmar) return false;
  const cuando = cuandoSeJuega(p);
  // Sin hora, recién falta cuando terminó el día.
  return !!cuando && +cuando + (p.hora ? DURA : DIA) < +ahora;
}

export function queSigue({ datos, jornadas, solicitudes, ahora }: Entrada) {
  const propias = datos.filter((d) => d.gestiona);
  const deTodas = (cumple: (p: Partido) => boolean) => propias.flatMap((d) => d.partidos.filter(cumple).map((p) => ({ p, liga: d.competencia.nombre ?? 'Competencia' })));
  const pasos: Paso[] = [];

  const todas = [...(jornadas?.jornadas ?? [])].sort((a, b) => +new Date(a.fechaInicio) - +new Date(b.fechaInicio));
  const esHoy = (j: ResumenJornada) => j.enPie > 0 && (mismoDia(new Date(j.fechaInicio), ahora) || (+new Date(j.fechaInicio) <= +ahora && +ahora <= +new Date(j.fechaFin)));
  const hoy = todas.filter(esHoy);
  const proximas = todas.filter((j) => !esHoy(j) && +new Date(j.fechaFin) >= +ahora);

  const sinResultado = deTodas((p) => faltaCargar(p, ahora)).map(({ p }) => p).sort(porMomento);
  if (sinResultado.length) {
    pasos.push({ id: 'resultados', titulo: plural(sinResultado.length, 'partido sin resultado', 'partidos sin resultado'), detalle: sinResultado.length === 1 ? rivales(sinResultado[0]) : `Desde ${rivales(sinResultado[0])}`, accion: 'Cargar' });
  }
  [...hoy, ...proximas].forEach((j) => {
    if (j.sinAvisar) pasos.push({ id: `avisar-${j._id}`, titulo: plural(j.sinAvisar, 'cambio sin avisar', 'cambios sin avisar'), detalle: diaDe(j), accion: 'Avisar', href: `/jornadas/${j._id}` });
  });
  if (solicitudes) pasos.push({ id: 'solicitudes', titulo: plural(solicitudes, 'solicitud por responder', 'solicitudes por responder'), accion: 'Responder', href: '/notificaciones' });
  [...hoy, ...proximas].forEach((j) => {
    if (+new Date(j.fechaInicio) - +ahora > ANTICIPO) return;
    if (j.sinPrincipal) pasos.push({ id: `arbitros-${j._id}`, titulo: plural(j.sinPrincipal, 'partido sin árbitro', 'partidos sin árbitro'), detalle: diaDe(j), accion: 'Asignar', href: `/jornadas/${j._id}` });
  });
  proximas.filter((j) => !j.partidos).forEach((j) => pasos.push({ id: `vacia-${j._id}`, titulo: 'Jornada sin partidos', detalle: diaDe(j), accion: 'Elegir', href: `/jornadas/${j._id}` }));

  const deJornada = proximas[0] ? `/jornadas/${proximas[0]._id}` : '/jornadas';
  const suspendidos = deTodas((p) => p.estado === 'suspendido');
  if (suspendidos.length) pasos.push({ id: 'suspendidos', titulo: plural(suspendidos.length, 'partido suspendido', 'partidos suspendidos'), detalle: lista(suspendidos.map((x) => x.liga)), accion: 'Reprogramar', href: deJornada });

  // Lo de cada liga: cerrar lo que terminó y sortear lo que está listo para arrancar.
  const datosFlojos: Paso[] = [];
  propias.forEach(({ competencia, detalle, partidos }) => {
    const liga = competencia.nombre ?? 'Competencia';
    const href = `/competencias/${competencia._id}`;
    const temporadas = detalle.temporadas ?? [];
    if (!temporadas.length) datosFlojos.push({ id: `sin-temporada-${competencia._id}`, titulo: 'Falta crear la temporada', detalle: liga, accion: 'Crear', href });
    temporadas.forEach((t) => {
      const fin = t.fechaFin ? new Date(t.fechaFin) : null;
      if (t.estado === 'finalizada') return;
      // Unos playoffs vacíos son lo normal hasta que termine la fase que los llena.
      const seLlenanSolas = new Set((t.fases ?? []).filter((f) => f.estado !== 'finalizada')
        .flatMap((f) => [f.configuracion?.progresion?.destinoGanadores, f.configuracion?.progresion?.destinoPerdedores]).filter(Boolean).map(String));
      (t.fases ?? []).forEach((f) => {
        if (f.estado === 'finalizada') return;
        const suyos = partidos.filter((p) => p.faseId === f._id);
        const equipos = (f.participaciones ?? []).length;
        const enlace = `${href}?tab=estructura&temporada=${t._id}&fase=${f._id}`;
        const donde = `${liga}, ${f.nombre || 'fase'}`;
        const esTabla = f.tipo === 'liga' || f.tipo === 'grupo';
        if (esTabla && suyos.length && suyos.every(cerrado)) pasos.push({ id: `cerrar-${f._id}`, titulo: 'Se jugaron todos los partidos', detalle: donde, accion: 'Cerrar fase', href: enlace });
        else if (fin && +fin < +ahora) return;
        else if (esTabla && equipos > 1 && !suyos.length) pasos.push({ id: `sortear-${f._id}`, titulo: 'Falta sortear los partidos', detalle: donde, accion: 'Sortear', href: enlace });
        else if (!equipos && !seLlenanSolas.has(f._id)) datosFlojos.push({ id: `sin-equipos-${f._id}`, titulo: 'Fase sin equipos', detalle: donde, accion: 'Sumar', href: enlace });
      });
    });
  });

  // Con los dos rivales definidos: una final que todavía no los tiene no se puede programar.
  const sinFecha = deTodas((p) => p.estado === 'programado' && !!p.fechaAConfirmar && !!p.equipoLocal && !!p.equipoVisitante);
  if (sinFecha.length) pasos.push({ id: 'sin-fecha', titulo: plural(sinFecha.length, 'partido sin fecha', 'partidos sin fecha'), detalle: lista(sinFecha.map((x) => x.liga)), accion: 'Armar', href: deJornada });
  pasos.push(...datosFlojos);

  // Lo que se juega hoy fuera de una jornada.
  const sueltosHoy = hoy.length ? 0 : datos.flatMap((d) => d.partidos).filter((p) => {
    const cuando = p.fechaAConfirmar || (p.estado !== 'programado' && p.estado !== 'en_juego') ? null : cuandoSeJuega(p);
    return !!cuando && mismoDia(cuando, ahora);
  }).length;
  return { pasos, sinResultado, hoy, proximas, sueltosHoy };
}

/** Cómo viene cada temporada en curso, primero la más atrasada. */
export function progresoDe(datos: DatosCompetencia[], ahora: Date): ProgresoTemporada[] {
  const temporadas = datos.flatMap(({ competencia, detalle, partidos }) => (detalle.temporadas ?? []).filter((t) => {
    const enFecha = !!t.fechaInicio && !!t.fechaFin && ahora >= new Date(t.fechaInicio) && ahora <= new Date(t.fechaFin);
    return enFecha || t.estado === 'en_curso';
  }).map((t): ProgresoTemporada => {
    const fases = [...(t.fases ?? [])].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)).map((f) => {
      const suyos = partidos.filter((p) => p.faseId === f._id);
      return { id: f._id, nombre: f.nombre || 'Fase', estado: f.estado, equipos: (f.participaciones ?? []).length, partidosJugados: suyos.filter((p) => p.estado === 'finalizado').length, partidosTotal: suyos.length };
    });
    return {
      id: t._id, competenciaId: competencia._id, competenciaNombre: competencia.nombre ?? 'Competencia', temporadaNombre: t.nombre,
      equipos: (t.participaciones ?? []).length, fechaInicio: t.fechaInicio, fechaFin: t.fechaFin, fases,
      partidosJugados: fases.reduce((n, f) => n + f.partidosJugados, 0), partidosTotal: fases.reduce((n, f) => n + f.partidosTotal, 0),
    };
  }));
  const atraso = (t: ProgresoTemporada) => {
    const [inicio, fin] = [+new Date(t.fechaInicio ?? ''), +new Date(t.fechaFin ?? '')];
    if (!(fin > inicio)) return 0;
    return Math.min(1, Math.max(0, (+ahora - inicio) / (fin - inicio))) - (t.partidosTotal ? t.partidosJugados / t.partidosTotal : 0);
  };
  return temporadas.sort((a, b) => atraso(b) - atraso(a));
}
