/**
 * Reglas para armar una edición con varias categorías ("el Nacional 2027"). Cada categoría es un
 * `Borrador` como el de una liga suelta: acá sólo se decide cuáles hay y qué comparten.
 */
import type { DatosAlta, DatosEdicion } from '../services/altaGuiadaService';
import { armarPedido, borradorVacio, conCantidadDeZonas, conFormato, conLiga, queFalta, type Borrador, type Forma, type PedidoAlta } from './reglas';

export type PasoEdicion = 'cuales' | 'cuando' | 'categorias';
export const PASOS_EDICION: PasoEdicion[] = ['cuales', 'cuando', 'categorias'];

/** "Foam Masculino": identifica a una categoría dentro de la competencia. */
export type Clave = string;
export const TODAS: { clave: Clave; modalidad: 'Foam' | 'Cloth'; categoria: 'Masculino' | 'Femenino' | 'Mixto' | 'Libre' }[] =
  (['Foam', 'Cloth'] as const).flatMap((modalidad) =>
    (['Masculino', 'Femenino', 'Mixto', 'Libre'] as const).map((categoria) => ({ clave: `${modalidad} ${categoria}`, modalidad, categoria })));

export type Duracion = 'dias' | 'meses' | 'anio';
export const DURACIONES: { valor: Duracion; texto: string; tipo: 'liga' | 'torneo'; recomendada: Forma }[] = [
  { valor: 'dias', texto: 'Un fin de semana', tipo: 'torneo', recomendada: 'grupos' },
  { valor: 'meses', texto: 'Unos meses', tipo: 'liga', recomendada: 'juntos' },
  { valor: 'anio', texto: 'Todo el año', tipo: 'liga', recomendada: 'juntos' },
];

export type BorradorEdicion = {
  /** null: una competencia nueva. */
  certamenId: string | null;
  nombre: string;
  tipo: 'liga' | 'torneo';
  /** Sólo se pregunta en una nueva: de acá salen el tipo y el formato que se recomienda. */
  duracion?: Duracion;
  temporada: Borrador['temporada'];
  /** Sólo las elegidas. */
  categorias: Record<Clave, Borrador>;
};

export type PedidoEdicion = {
  certamenId?: string;
  certamen?: { organizacion: string; nombre: string; tipo: string };
  temporada: PedidoAlta['temporada'];
  categorias: (Omit<PedidoAlta, 'temporada' | 'competencia'> & { modalidad?: string; categoria?: string })[];
};

const claveDe = (d: DatosAlta): Clave => `${d.competencia.modalidad} ${d.competencia.categoria}`;
export const datosDe = (e: DatosEdicion | null, clave: Clave): DatosAlta | null => e?.categorias.find((d) => claveDe(d) === clave) ?? null;

export const elegidas = (b: BorradorEdicion): Clave[] => TODAS.map((t) => t.clave).filter((c) => b.categorias[c]);

/** Las que se pueden tildar: las que ya existen y maneja, y las que faltan si puede crear. */
export const ofrecidas = (e: DatosEdicion | null, puedeCrear: boolean) =>
  TODAS.map((t) => ({ ...t, existe: !!datosDe(e, t.clave) }))
    .filter((t) => t.existe || (puedeCrear && !e?.ajenas.some((a) => `${a.modalidad} ${a.categoria}` === t.clave)));

const categoriaNueva = (clave: Clave, datos: DatosAlta | null): Borrador => {
  if (datos) return conLiga(borradorVacio(), datos);
  const { modalidad, categoria } = TODAS.find((t) => t.clave === clave)!;
  return { ...borradorVacio(), ligaId: null, nueva: { modalidad, categoria, tipo: 'liga', nombre: null } };
};

export const edicionVacia = (): BorradorEdicion => ({ certamenId: null, nombre: '', tipo: 'liga', temporada: borradorVacio().temporada, categorias: {} });

/** Arranca como la última vez: las mismas categorías, con sus equipos y su formato, y el año que sigue. */
export const edicionDesde = (e: DatosEdicion): BorradorEdicion => {
  const ultimas = e.categorias.filter((d) => d.enUltima);
  const base = Object.fromEntries(ultimas.map((d) => [claveDe(d), categoriaNueva(claveDe(d), d)]));
  return {
    certamenId: e.certamen._id,
    nombre: e.certamen.nombre,
    tipo: e.certamen.tipo === 'torneo' ? 'torneo' : 'liga',
    temporada: Object.values(base)[0]?.temporada ?? borradorVacio().temporada,
    categorias: base,
  };
};

export const alternarCategoria = (b: BorradorEdicion, e: DatosEdicion | null, clave: Clave): BorradorEdicion => {
  const { [clave]: estaba, ...resto } = b.categorias;
  return { ...b, categorias: estaba ? resto : { ...b.categorias, [clave]: categoriaNueva(clave, datosDe(e, clave)) } };
};

/** La categoría con lo que comparte con las demás (fechas y nombre), como la espera cada paso. */
export const categoriaCompleta = (b: BorradorEdicion, clave: Clave): Borrador => {
  const c = b.categorias[clave];
  return { ...c, temporada: b.temporada, nueva: { ...c.nueva, tipo: b.tipo, nombre: `${b.nombre.trim()} ${clave}` } };
};

const mismoFormato = (x: Borrador, y: Borrador) => x.formato === y.formato && x.clasifican === y.clasifican && x.zonas.length === y.zonas.length
  && x.torneos === y.torneos && x.movimientos === y.movimientos;

/** Al elegir cómo se juega una, las que todavía no tienen formato la siguen hasta que elijan el suyo: casi siempre es igual. */
export const cambiarCategoria = (b: BorradorEdicion, clave: Clave, nueva: Borrador): BorradorEdicion => {
  if (mismoFormato(b.categorias[clave], nueva)) return { ...b, categorias: { ...b.categorias, [clave]: nueva } };
  const categorias = { ...b.categorias, [clave]: { ...nueva, sigueA: undefined } };
  if (nueva.formato && nueva.formato !== 'repetir') {
    for (const c of Object.keys(categorias)) {
      if (c === clave || (categorias[c].formato && categorias[c].sigueA !== clave)) continue;
      // Con el mismo formato no se toca el reparto de equipos que ya hizo la persona.
      const base = categorias[c].formato === nueva.formato ? categorias[c] : conFormato(categorias[c], null, nueva.formato);
      const igual = conCantidadDeZonas(base, null, nueva.zonas.length);
      categorias[c] = { ...igual, clasifican: nueva.clasifican, torneos: nueva.torneos, movimientos: nueva.movimientos, sigueA: clave };
    }
  }
  return { ...b, categorias };
};

export const faltaEnCategoria = (b: BorradorEdicion, e: DatosEdicion | null, clave: Clave) =>
  queFalta('como', b.categorias[clave], datosDe(e, clave), '');

export const queFaltaEdicion = (paso: PasoEdicion, b: BorradorEdicion, e: DatosEdicion | null): string | null => {
  const claves = elegidas(b);
  if (paso === 'cuales') {
    if (!b.nombre.trim()) return 'Ponele un nombre.';
    if (!b.certamenId && !b.duracion) return 'Elegí cuánto dura.';
    return claves.length ? null : 'Elegí al menos una categoría.';
  }
  if (paso === 'cuando') {
    for (const c of claves) {
      const falta = queFalta('cuando', categoriaCompleta(b, c), datosDe(e, c), '');
      if (falta) return falta;
    }
    return null;
  }
  const sin = claves.find((c) => faltaEnCategoria(b, e, c));
  return sin ? `Falta elegir cómo se juega ${sin}.` : null;
};

export const pasoPermitidoEdicion = (pedido: string | null, b: BorradorEdicion, e: DatosEdicion | null): PasoEdicion => {
  const trabado = PASOS_EDICION.findIndex((p) => queFaltaEdicion(p, b, e) !== null);
  const tope = trabado === -1 ? PASOS_EDICION.length - 1 : trabado;
  return PASOS_EDICION[Math.min(Math.max(PASOS_EDICION.indexOf(pedido as PasoEdicion), 0), tope)];
};

export const armarPedidoEdicion = (b: BorradorEdicion, e: DatosEdicion | null, organizacion: { id: string; nombre: string }): PedidoEdicion => {
  const pedidos = elegidas(b).map((clave) => armarPedido(categoriaCompleta(b, clave), datosDe(e, clave), organizacion));
  return {
    ...(b.certamenId ? { certamenId: b.certamenId } : { certamen: { organizacion: organizacion.id, nombre: b.nombre.trim(), tipo: b.tipo } }),
    temporada: pedidos[0].temporada,
    categorias: pedidos.map(({ temporada, competencia, ...c }) => ({
      ...c, ...(competencia ? { modalidad: competencia.modalidad ?? undefined, categoria: competencia.categoria ?? undefined } : {}),
    })),
  };
};
