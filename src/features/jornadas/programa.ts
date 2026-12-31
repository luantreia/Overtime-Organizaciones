/** Cuentas del programa de una jornada: qué se pisa, cómo acomodarlo y cómo contarlo. Sin pantalla. */
import type { ActividadEnSede, DetalleJornada, Jornada, Lugar, PartidoJornada } from './jornadasService';
import { diaPartido, fechaDePartido, fechaParaGuardar } from '../../shared/utils/fechaPartido';

/** Un partido en el programa. `minuto` se cuenta desde las 00:00 del día de la jornada. */
export type Fila = { partido: PartidoJornada; minuto: number; lugar: number; cancha: string | null };
export type Choque = { grave: boolean; texto: string };

const DIA = 1440;
/** Entre que termina en una sede y arranca en la otra. */
const VIAJE = 60;
const MADRUGADA = 6 * 60;
const dos = (n: number) => String(n).padStart(2, '0');

export const titulo = (p: PartidoJornada) => `${p.local?.nombre ?? 'Por definir'} vs ${p.visitante?.nombre ?? 'Por definir'}`;
export const categoria = (p: PartidoJornada) => [p.competencia.modalidad, p.competencia.categoria].filter(Boolean).join(' ') || p.competencia.nombre;
/** Para mostrar: de qué liga es y qué fecha de esa liga. */
export const categoriaYFecha = (p: PartidoJornada) => `${categoria(p)}${p.numeroFecha ? `, Fecha ${p.numeroFecha}` : ''}`;
export const nombreLugar = (l: Lugar | undefined, i = 0) => l?.ubicacion || `Lugar ${i + 1}`;
/** Las canchas para elegir. Una sola sin nombre es `[null]`. */
export const canchasDe = (l: Lugar | undefined): (string | null)[] => (l?.canchas.length ? l.canchas : [null]);
/** Se puede cambiar de hora o sacar: es de una liga propia y no empezó. */
export const seMueve = (p: PartidoJornada) => p.propio && (p.estado === 'programado' || p.estado === 'suspendido');

const medianoche = (dia: string) => +new Date(`${dia}T00:00:00`);
export const minutoDe = (fecha: string, dia: string) => Math.floor((+(fechaDePartido(fecha) ?? 0) - medianoche(dia)) / 60000);
export const horaDe = (minuto: number) => `${dos(Math.floor((((minuto % DIA) + DIA) % DIA) / 60))}:${dos(((minuto % 60) + 60) % 60)}`;
/** Una hora de la madrugada en una jornada que empezó a la tarde es del día siguiente. */
export const minutoDeHora = (hora: string, inicio: number) => {
  const [h, m] = hora.split(':').map(Number);
  const minuto = h * 60 + m;
  return minuto < MADRUGADA && inicio >= 12 * 60 ? minuto + DIA : minuto;
};
export const fechaDeFila = (f: Fila, dia: string) => {
  const d = new Date(`${dia}T00:00:00`);
  d.setMinutes(f.minuto);
  return fechaParaGuardar(`${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`, `${dos(d.getHours())}:${dos(d.getMinutes())}`);
};

const lugarDe = (p: PartidoJornada, lugares: Lugar[]) =>
  lugares.findIndex((l) => (l.sede ? l.sede === p.sede : !p.sede && l.ubicacion.trim().toLowerCase() === p.ubicacion.trim().toLowerCase()));
export const ordenar = (filas: Fila[]) => [...filas].sort((a, b) => a.minuto - b.minuto || a.lugar - b.lugar || (a.cancha ?? '').localeCompare(b.cancha ?? ''));
export const filasDe = ({ jornada, programa }: DetalleJornada): Fila[] => {
  const dia = diaPartido(jornada.fechaInicio);
  return ordenar(programa.map((partido) => ({ partido, minuto: minutoDe(partido.fecha, dia), lugar: Math.max(0, lugarDe(partido, jornada.lugares)), cancha: partido.cancha })));
};

// --- Choques ---

const equiposDe = (p: PartidoJornada) => [p.local, p.visitante].filter((e): e is { _id: string; nombre: string } => !!e);
const enComun = (a: PartidoJornada, b: PartidoJornada) => equiposDe(a).filter((e) => equiposDe(b).some((x) => x._id === e._id));
const personasEnComun = (a: PartidoJornada, b: PartidoJornada) => [...new Map(a.personas.filter((x) => b.personas.some((y) => y.usuarioId === x.usuarioId)).map((x) => [x.usuarioId, x])).values()];
/** Masculino y femenino de un equipo son otras personas y pueden jugar a la vez. En lo demás puede haber gente en común. */
const compartenGente = (a: PartidoJornada, b: PartidoJornada) =>
  a.competencia.categoria === b.competencia.categoria || ![a, b].every((p) => ['Masculino', 'Femenino'].includes(p.competencia.categoria ?? ''));
/** Equipos que arbitran uno y juegan el otro. */
const arbitraYJuega = (a: PartidoJornada, b: PartidoJornada) => a.arbitran.filter((e) => equiposDe(b).some((x) => x._id === e._id));

/** Al acomodar no van a la misma hora: comparten jugadores, árbitro, o el que arbitra uno juega el otro. */
const incompatibles = (a: PartidoJornada, b: PartidoJornada) =>
  personasEnComun(a, b).length > 0 || (compartenGente(a, b) && (enComun(a, b).length > 0 || arbitraYJuega(a, b).length > 0 || arbitraYJuega(b, a).length > 0));

type Contexto = { jornada: Pick<Jornada, 'minutosPorPartido' | 'lugares' | 'fechaInicio'>; ocupado: PartidoJornada[]; actividades?: ActividadEnSede[] };

/** Qué hay para revisar en cada partido. Lo grave no se puede jugar así; lo demás conviene mirarlo. */
export function choquesDe(filas: Fila[], { jornada, ocupado, actividades = [] }: Contexto): Map<string, Choque[]> {
  const { minutosPorPartido: dura, lugares } = jornada;
  const dia = diaPartido(jornada.fechaInicio);
  const mapa = new Map<string, Choque[]>();
  const sumar = (f: Fila, grave: boolean, texto: string) => {
    const lista = mapa.get(f.partido._id) ?? [];
    if (!lista.some((c) => c.texto === texto)) lista.push({ grave, texto });
    mapa.set(f.partido._id, lista);
  };
  // Lo que sólo conviene mirar se junta en una línea por partido.
  const suaves = () => ({
    seguidos: new Set<string>(), sinViaje: new Set<string>(), otraSede: new Set<string>(), arbitraEnOtra: new Set<string>(),
    seDivide: new Set<string>(), comparte: new Set<string>(), arbitraJugando: new Set<string>(), arbitraDoble: new Set<string>(),
  });
  const mirar = (f: Fila, g: Fila, s: ReturnType<typeof suaves>) => {
    const falta = Math.abs(f.minuto - g.minuto);
    const juntos = falta < dura;
    const lejos = f.lugar !== g.lugar;
    const otro = `${titulo(g.partido)} (${horaDe(g.minuto)}${lejos ? `, ${nombreLugar(lugares[g.lugar], g.lugar)}` : ''})`;
    if (juntos && !lejos && f.cancha === g.cancha) sumar(f, true, `La cancha está ocupada por ${otro}`);
    const comparten = compartenGente(f.partido, g.partido);
    const mismaCategoria = f.partido.competencia.categoria === g.partido.competencia.categoria;
    const sinTiempo = falta < dura + VIAJE;
    enComun(f.partido, g.partido).forEach((e) => {
      if (juntos && mismaCategoria) sumar(f, true, `${e.nombre} juega a la vez ${otro}`);
      else if (juntos) (comparten ? s.comparte : s.seDivide).add(e.nombre);
      else if (!comparten) return;
      else if (lejos) (sinTiempo ? s.sinViaje : s.otraSede).add(e.nombre);
      else if (falta < dura * 2) s.seguidos.add(e.nombre);
    });
    personasEnComun(f.partido, g.partido).forEach((x) => {
      if (juntos) sumar(f, true, `${x.nombre} también arbitra ${otro}`);
      else if (lejos) (sinTiempo ? s.sinViaje : s.arbitraEnOtra).add(x.nombre);
    });
    arbitraYJuega(f.partido, g.partido).forEach((e) => {
      if (juntos) s.arbitraJugando.add(e.nombre);
      else if (lejos && comparten) (sinTiempo ? s.sinViaje : s.otraSede).add(e.nombre);
    });
    if (juntos && lejos) f.partido.arbitran.filter((e) => g.partido.arbitran.some((x) => x._id === e._id)).forEach((e) => s.arbitraDoble.add(e.nombre));
  };
  filas.forEach((f) => {
    // No se sabe qué cancha usa la actividad: conviene mirarlo, pero puede entrar igual. Va primero: en la lista se lee un solo aviso.
    actividades.filter((a) => a.sede === lugares[f.lugar]?.sede).forEach((a) => {
      const [desde, hasta] = [a.fechaInicio, a.fechaFin].map((x) => Math.floor((+new Date(x) - medianoche(dia)) / 60000));
      if (f.minuto < hasta && desde < f.minuto + dura) sumar(f, false, `${a.nombre ? `“${a.nombre}”` : 'Otra actividad'} usa la sede de ${horaDe(desde)} a ${horaDe(hasta)}`);
    });
    const s = suaves();
    filas.forEach((g) => { if (f !== g) mirar(f, g, s); });
    const decir = (quienes: Set<string>, uno: string, varios: string) => { if (quienes.size) sumar(f, false, `${[...quienes].join(' y ')} ${quienes.size === 1 ? uno : varios}`); };
    decir(s.seguidos, 'juega dos seguidos', 'juegan dos seguidos');
    decir(s.sinViaje, 'tiene menos de una hora para llegar de una sede a la otra', 'tienen menos de una hora para llegar de una sede a la otra');
    decir(new Set([...s.otraSede].filter((n) => !s.sinViaje.has(n))), 'también juega en otra sede', 'también juegan en otra sede');
    decir(new Set([...s.arbitraEnOtra].filter((n) => !s.sinViaje.has(n))), 'también arbitra en otra sede', 'también arbitran en otra sede');
    decir(s.seDivide, 'juega a la vez con otra categoría', 'juegan a la vez con otra categoría');
    decir(s.comparte, 'juega a la vez en otra categoría y puede compartir jugadores', 'juegan a la vez en otra categoría y pueden compartir jugadores');
    decir(s.arbitraJugando, 'arbitra acá mientras juega otro partido', 'arbitran acá mientras juegan otro partido');
    decir(s.arbitraDoble, 'arbitra a la vez en otra sede', 'arbitran a la vez en otra sede');
    ocupado.filter((o) => !filas.some((g) => g.partido._id === o._id)).forEach((o) => {
      const falta = Math.abs(f.minuto - minutoDe(o.fecha, dia));
      const otro = `${titulo(o)} a las ${horaDe(minutoDe(o.fecha, dia))}`;
      if (falta < dura && o.sede && o.sede === lugares[f.lugar]?.sede && o.cancha === f.cancha) sumar(f, true, `La cancha está ocupada por ${otro}, fuera de esta jornada`);
      if (falta >= Math.max(dura, 60)) return;
      enComun(f.partido, o).forEach((e) => sumar(f, f.partido.competencia.categoria === o.competencia.categoria, `${e.nombre} juega ${otro}, fuera de esta jornada`));
      personasEnComun(f.partido, o).forEach((x) => sumar(f, true, `${x.nombre} arbitra ${otro}, fuera de esta jornada`));
    });
    if (f.minuto < -12 * 60 || f.minuto > 2 * DIA) sumar(f, true, 'Quedó con otra fecha: ponele una hora de este día');
  });
  return mapa;
}

// --- Acomodar ---

const afuera = (p: PartidoJornada, minuto: number, { jornada, ocupado }: Contexto) => {
  const dia = diaPartido(jornada.fechaInicio);
  return ocupado.some((o) => o._id !== p._id && incompatibles(p, o) && Math.abs(minuto - minutoDe(o.fecha, dia)) < Math.max(60, jornada.minutosPorPartido));
};
const canchaLibre = (filas: Fila[], minuto: number, lugar: number, cancha: string | null, { jornada, ocupado }: Contexto) => {
  const dura = jornada.minutosPorPartido;
  const sede = jornada.lugares[lugar]?.sede;
  return !filas.some((f) => f.lugar === lugar && f.cancha === cancha && Math.abs(f.minuto - minuto) < dura)
    && !ocupado.some((o) => !!sede && o.sede === sede && o.cancha === cancha && !filas.some((f) => f.partido._id === o._id) && Math.abs(minutoDe(o.fecha, diaPartido(jornada.fechaInicio)) - minuto) < dura);
};
const entra = (p: PartidoJornada, minuto: number, lugar: number, filas: Fila[], ctx: Contexto) =>
  !filas.some((f) => Math.abs(f.minuto - minuto) < ctx.jornada.minutosPorPartido + (f.lugar === lugar ? 0 : VIAJE) && incompatibles(p, f.partido)) && !afuera(p, minuto, ctx);

const inicioDe = (j: Contexto['jornada']) => minutoDe(j.fechaInicio, diaPartido(j.fechaInicio));
const TURNOS = 60;

/** El primer hueco del lugar donde el partido no se pisa con nada. */
export function agregar(filas: Fila[], p: PartidoJornada, lugar: number, ctx: Contexto): Fila[] {
  const canchas = canchasDe(ctx.jornada.lugares[lugar]);
  for (let t = 0; t < TURNOS; t += 1) {
    const minuto = inicioDe(ctx.jornada) + t * ctx.jornada.minutosPorPartido;
    const cancha = canchas.find((c) => canchaLibre(filas, minuto, lugar, c, ctx));
    if (cancha !== undefined && entra(p, minuto, lugar, filas, ctx)) return ordenar([...filas, { partido: p, minuto, lugar, cancha }]);
  }
  return ordenar([...filas, { partido: p, minuto: inicioDe(ctx.jornada), lugar, cancha: canchas[0] }]);
}

/**
 * Vuelve a repartir horas y canchas, sin cambiar de sede. Nadie juega ni arbitra dos a la vez; si se
 * puede, ningún equipo juega dos seguidos ni se divide entre masculino y femenino, y cada cancha sigue con la misma categoría para no cambiar
 * de pelotas en cada partido. Lo que ya se jugó queda donde está.
 */
export function acomodar(filas: Fila[], ctx: Contexto): Fila[] {
  const dura = ctx.jornada.minutosPorPartido;
  const listas = filas.filter((f) => !seMueve(f.partido));
  const faltan = ordenar(filas.filter((f) => seMueve(f.partido)));
  for (let t = 0; t < TURNOS && faltan.length; t += 1) {
    const minuto = inicioDe(ctx.jornada) + t * dura;
    ctx.jornada.lugares.forEach((l, lugar) => canchasDe(l).forEach((cancha) => {
      if (!canchaLibre(listas, minuto, lugar, cancha, ctx)) return;
      const anterior = listas.find((f) => f.lugar === lugar && f.cancha === cancha && f.minuto === minuto - dura);
      const recien = listas.filter((f) => Math.abs(f.minuto - minuto) < dura * 2);
      // Los equipos con más partidos por delante van primero: si no, quedan todos juntos al final.
      const pendientes = (p: PartidoJornada) => Math.max(0, ...equiposDe(p).map((e) => faltan.filter((x) => equiposDe(x.partido).some((y) => y._id === e._id)).length));
      const [mejor] = faltan
        .filter((f) => f.lugar === lugar && entra(f.partido, minuto, lugar, listas, ctx))
        .map((f, orden) => ({
          f, orden, carga: pendientes(f.partido),
          seguidos: Math.max(0, ...recien.filter((r) => enComun(f.partido, r.partido).length).map((r) => (Math.abs(r.minuto - minuto) < dura ? 2 : compartenGente(f.partido, r.partido) ? 1 : 0))),
          cambia: anterior && categoria(anterior.partido) !== categoria(f.partido) ? 1 : 0,
        }))
        .sort((a, b) => a.seguidos - b.seguidos || a.cambia - b.cambia || b.carga - a.carga || a.orden - b.orden);
      if (!mejor) return;
      listas.push({ ...mejor.f, minuto, cancha });
      faltan.splice(faltan.indexOf(mejor.f), 1);
    }));
  }
  return ordenar([...listas, ...faltan]);
}

/** Los próximos `n` de una lista: primero los que quedaron de antes, después por fecha de la liga, repartidos entre los
 * equipos y, si se puede, sin los que ese día ya van a otra sede. */
export function elegirProximos(pendientes: PartidoJornada[], filas: Fila[], n: number, lugar = 0): PartidoJornada[] {
  const elegidos: PartidoJornada[] = [];
  const veces = (id: string) => [...filas.map((f) => f.partido), ...elegidos].filter((p) => equiposDe(p).some((e) => e._id === id)).length;
  const enOtra = (id: string, p: PartidoJornada) => filas.some((f) => f.lugar !== lugar && compartenGente(f.partido, p) && equiposDe(f.partido).some((e) => e._id === id));
  const leFaltan = (id: string) => pendientes.filter((p) => !elegidos.includes(p) && equiposDe(p).some((e) => e._id === id)).length;
  while (elegidos.length < n) {
    const [mejor] = pendientes.filter((p) => !elegidos.includes(p)).map((p, orden) => {
      const ids = equiposDe(p).map((e) => e._id);
      return {
        p, orden,
        atraso: p.motivo === 'sin_fecha' ? 1 : 0,
        // Sin equipos todavía (una semifinal): al final.
        porDefinir: ids.length < 2 ? 1 : 0,
        fecha: p.numeroFecha ?? Infinity,
        lejos: ids.filter((id) => enOtra(id, p)).length,
        repite: Math.max(0, ...ids.map(veces)),
        faltan: ids.reduce((s, id) => s + leFaltan(id), 0),
      };
    }).sort((a, b) => a.atraso - b.atraso || a.porDefinir - b.porDefinir || (a.fecha === b.fecha ? 0 : a.fecha - b.fecha) || a.lejos - b.lejos || a.repite - b.repite || b.faltan - a.faltan || a.orden - b.orden);
    if (!mejor) break;
    elegidos.push(mejor.p);
  }
  return elegidos;
}

/** El programa para mandar por WhatsApp. */
export function textoPrograma(jornada: Pick<Jornada, 'nombre' | 'fechaInicio' | 'lugares'>, filas: Fila[]): string {
  const cuando = new Date(jornada.fechaInicio).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  const bloques = jornada.lugares.map((l, i) => {
    const suyas = ordenar(filas).filter((f) => f.lugar === i);
    if (!suyas.length) return '';
    const lineas = suyas.map((f) => `${horaDe(f.minuto)}${f.cancha ? ` · ${f.cancha}` : ''} · ${titulo(f.partido)} (${categoriaYFecha(f.partido)})`);
    return [l.ubicacion ? `📍 *${l.ubicacion}*` : '', ...lineas].filter(Boolean).join('\n');
  }).filter(Boolean);
  return [`*${jornada.nombre}* · ${cuando}`, ...bloques].join('\n\n');
}

/** Por qué esta persona no puede tomar este partido junto con los que ya tiene. */
export function impedimento(f: Fila, otras: Fila[], dura: number): string | null {
  for (const o of otras) {
    if (o.partido._id === f.partido._id) continue;
    if (Math.abs(o.minuto - f.minuto) < dura) return `Se pisa con ${titulo(o.partido)}, ${horaDe(o.minuto)}`;
  }
  return null;
}

/** Si para tomar este partido tiene que ir de una sede a la otra. Se puede, pero conviene evitarlo. */
export function viaje(f: Fila, otras: Fila[], lugares: Lugar[], dura: number): string | null {
  const [cerca] = otras.filter((o) => o.partido._id !== f.partido._id && o.lugar !== f.lugar).sort((a, b) => Math.abs(a.minuto - f.minuto) - Math.abs(b.minuto - f.minuto));
  if (!cerca) return null;
  const donde = `${nombreLugar(lugares[cerca.lugar], cerca.lugar)} (${horaDe(cerca.minuto)})`;
  return Math.abs(cerca.minuto - f.minuto) < dura + VIAJE ? `Va a tener menos de una hora para el viaje: también va a ${donde}` : `Tiene que viajar: también va a ${donde}`;
}
