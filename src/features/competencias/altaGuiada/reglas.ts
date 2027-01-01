/**
 * Reglas del asistente para armar una liga: qué pasos hay, qué falta en cada uno y qué se manda.
 * Sin React ni red, para poder probarlas. El backend vuelve a validar todo (altaGuiadaPura.js).
 */
import type { DatosAlta, EquipoOpcion, TipoFase } from '../services/altaGuiadaService';

export type FormatoLiga = 'liga' | 'liga_playoff' | 'grupos_playoff' | 'eliminacion';
/** Cómo se reparten los equipos: la primera pregunta del formato. Sale de `formato` y `zonas`, no se guarda. */
export type Forma = 'juntos' | 'grupos' | 'divisiones' | 'cruces';
export type Paso = 'que' | 'cuando' | 'como' | 'quienes' | 'revisar';

export type EquipoElegido = { id: string; nombre: string; escudo?: string; zona: string | null; directo: boolean };

export type Borrador = {
  /** undefined: todavía no eligió. null: categoría nueva (ver edicion.ts). */
  ligaId?: string | null;
  nueva: { modalidad: 'Foam' | 'Cloth' | null; categoria: 'Masculino' | 'Femenino' | 'Mixto' | 'Libre' | null; tipo: 'liga' | 'torneo'; nombre: string | null };
  temporada: { nombre: string; fechaInicio: string; fechaFin: string };
  formato: FormatoLiga | 'repetir' | null;
  /** De qué categoría tomó el formato, mientras no elija el suyo (ver edicion.ts). */
  sigueA?: string;
  clasifican: number | 'todos';
  zonas: string[];
  equipos: EquipoElegido[];
  /** null: lo que convenga según los equipos. */
  fixture: boolean | null;
};

export type PedidoAlta = {
  competenciaId?: string;
  competencia?: { organizacion: string; nombre: string; modalidad: string | null; categoria: string | null; tipo: string };
  temporada: { nombre: string; fechaInicio: string; fechaFin?: string };
  copiarDe?: string;
  formato?: FormatoLiga;
  clasifican: number;
  equipos: { equipo: string; zona?: string }[];
  generarFixture: boolean;
};

const LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const MAX_ZONAS = 4;

/** En diciembre se arma la temporada que viene. */
const anioProbable = (hoy: Date) => String(new Date(hoy.getTime() + 60 * 86_400_000).getFullYear());

export const borradorVacio = (hoy = new Date()): Borrador => ({
  nueva: { modalidad: null, categoria: null, tipo: 'liga', nombre: null },
  temporada: { nombre: anioProbable(hoy), fechaInicio: '', fechaFin: '' },
  formato: null,
  clasifican: 4,
  zonas: [],
  equipos: [],
  fixture: null,
});

export const PASOS: Paso[] = ['que', 'cuando', 'como', 'quienes', 'revisar'];

/** Con qué fase arranca la temporada: decide si hay divisiones, grupos o cruces. */
export const tipoInicial = (b: Borrador, datos: DatosAlta | null): TipoFase | null => {
  if (b.formato === 'repetir') return datos?.anterior?.fases[0]?.tipo ?? null;
  if (b.formato === 'grupos_playoff') return 'grupo';
  if (b.formato === 'eliminacion') return 'playoff';
  return b.formato ? 'liga' : null;
};

/** Cuántas zonas se pueden elegir; vacío si la pregunta no corresponde. */
export const opcionesZonas = (b: Borrador, datos: DatosAlta | null): number[] => {
  const tipo = tipoInicial(b, datos);
  const tope = Math.max(MAX_ZONAS, b.zonas.length);
  const desde = (n: number) => Array.from({ length: tope - n + 1 }, (_, i) => i + n);
  if (tipo === 'grupo') return desde(b.formato === 'repetir' ? 1 : 2);
  if (tipo === 'liga' && b.formato === 'repetir') return desde(1);
  // En una nueva, jugar en divisiones se elige en «cómo se juega»: acá sólo se cambia cuántas.
  if (formaDe(b) === 'divisiones') return desde(2);
  return [];
};

export const etiquetaZona = (zona: string, tipo: TipoFase | null) =>
  zona.length <= 2 ? `${tipo === 'grupo' ? 'Grupo' : 'División'} ${zona}` : zona;

export const preguntaClasificados = (b: Borrador, datos: DatosAlta | null) =>
  b.formato === 'repetir' ? !!datos?.anterior?.preguntaClasificados : b.formato === 'liga_playoff' || b.formato === 'grupos_playoff';

const menosPoblada = (zonas: string[], equipos: EquipoElegido[]) =>
  zonas.reduce((m, z) => (equipos.filter((e) => e.zona === z).length < equipos.filter((e) => e.zona === m).length ? z : m));

/** Nadie queda sin zona: a quien le falta, o la suya ya no existe, le toca la que tiene menos equipos. */
const repartir = (equipos: EquipoElegido[], zonas: string[]): EquipoElegido[] => {
  if (zonas.length === 0) return equipos.map((e) => ({ ...e, zona: null }));
  const lista = equipos.map((e) => ({ ...e, zona: e.zona && zonas.includes(e.zona) ? e.zona : null }));
  for (const e of lista) if (!e.zona) e.zona = menosPoblada(zonas, lista);
  return lista;
};

export const conCantidadDeZonas = (b: Borrador, datos: DatosAlta | null, n: number): Borrador => {
  const sola = n <= 1 && tipoInicial(b, datos) !== 'grupo';
  const zonas = [...b.zonas];
  for (const l of LETRAS) if (zonas.length < n && !zonas.includes(l)) zonas.push(l);
  const finales = sola ? [] : zonas.slice(0, n);
  return { ...b, zonas: finales, equipos: repartir(b.equipos, finales) };
};

export const conFormato = (b: Borrador, datos: DatosAlta | null, formato: Borrador['formato']): Borrador => {
  const anterior = datos?.anterior;
  if (formato === 'repetir' && anterior) {
    const zonaDe = new Map(anterior.equipos.map((e) => [e.equipo, e.zona]));
    const zonas = [...new Set(anterior.equipos.map((e) => e.zona).filter((z): z is string => !!z))].sort();
    const usadas = zonas.length === 0 && anterior.fases[0]?.tipo === 'grupo' ? ['A'] : zonas;
    return {
      ...b, formato, clasifican: anterior.clasifican, zonas: usadas,
      equipos: repartir(b.equipos.map((e) => ({ ...e, zona: zonaDe.get(e.id) ?? null })), usadas),
    };
  }
  // Las divisiones de antes no sirven de grupos: dejarían a los fuertes de un lado y a los demás del otro.
  const equipos = b.equipos.map((e) => ({ ...e, zona: null }));
  const base: Borrador = { ...b, formato, clasifican: formato === 'grupos_playoff' ? 2 : 4, zonas: [], equipos };
  return conCantidadDeZonas(base, datos, formato === 'grupos_playoff' ? 2 : 1);
};

export const formaDe = (b: Borrador): Forma | null => {
  if (b.formato === 'grupos_playoff') return 'grupos';
  if (b.formato === 'eliminacion') return 'cruces';
  if (b.formato === 'liga') return b.zonas.length > 1 ? 'divisiones' : 'juntos';
  return b.formato === 'liga_playoff' ? 'juntos' : null;
};

export const conForma = (b: Borrador, datos: DatosAlta | null, forma: Forma): Borrador => {
  const formato = { juntos: 'liga_playoff', grupos: 'grupos_playoff', divisiones: 'liga', cruces: 'eliminacion' } as const;
  const nuevo = conFormato(b, datos, formato[forma]);
  return forma === 'divisiones' ? conCantidadDeZonas(nuevo, datos, 2) : nuevo;
};

/** Los grupos y divisiones se guardan en cada equipo: los que quedan vacíos no se crean, y hay que decirlo. */
export const avisoZonasVacias = (b: Borrador, datos: DatosAlta | null): string | null => {
  const vacias = b.zonas.filter((z) => !b.equipos.some((e) => e.zona === z));
  if (b.zonas.length < 2 || !vacias.length) return null;
  const grupos = tipoInicial(b, datos) === 'grupo';
  if (vacias.length === b.zonas.length) {
    return `${grupos ? 'Los grupos' : 'Las divisiones'} se arman con los equipos: si creás sin equipos, no quedan ${grupos ? 'guardados' : 'guardadas'}.`;
  }
  const nombres = vacias.map((z) => etiquetaZona(z, tipoInicial(b, datos))).join(', ');
  return vacias.length === 1 ? `${nombres} no tiene equipos: no se va a crear.` : `${nombres} no tienen equipos: no se van a crear.`;
};

/** Lo que se va a jugar, en orden, para mostrarlo antes de crear. */
export const recorrido = (b: Borrador, datos: DatosAlta | null): string[] => {
  if (b.formato === 'repetir') return datos?.anterior?.fases.map((f) => f.nombre) ?? [];
  const pasan = b.clasifican === 'todos' ? 'pasan todos' : `${b.clasifican === 1 ? 'pasa' : 'pasan'} ${b.clasifican}${b.formato === 'grupos_playoff' ? ' de cada uno' : ''}`;
  switch (formaDe(b)) {
    case 'juntos': return ['Todos contra todos', ...(b.formato === 'liga_playoff' ? [`Playoffs (${pasan})`] : []), 'Campeón'];
    case 'grupos': return [`${b.zonas.length} grupos`, `Playoffs (${pasan})`, 'Campeón'];
    case 'divisiones': return [`${b.zonas.length} divisiones`, 'Un campeón en cada una'];
    case 'cruces': return ['Playoffs', 'Campeón'];
    default: return [];
  }
};

/** Al elegir una liga que ya existe, todo arranca como la última temporada. */
export const conLiga = (b: Borrador, datos: DatosAlta): Borrador => {
  const { anterior, temporadas } = datos;
  const porId = new Map(datos.equipos.map((e) => [e._id, e]));
  let nombre = anterior && /^\d{4}$/.test(anterior.nombre) ? String(Number(anterior.nombre) + 1) : b.temporada.nombre;
  while (/^\d{4}$/.test(nombre) && temporadas.includes(nombre)) nombre = String(Number(nombre) + 1);
  const equipos = (anterior?.equipos ?? []).flatMap(({ equipo }) => {
    const e = porId.get(equipo);
    return e ? [{ id: e._id, nombre: e.nombre, escudo: e.escudo, zona: null, directo: true }] : [];
  });
  const base: Borrador = { ...borradorVacio(), ligaId: datos.competencia._id, temporada: { nombre, fechaInicio: '', fechaFin: '' }, equipos };
  return anterior ? conFormato(base, datos, 'repetir') : base;
};

export const alternarEquipo = (b: Borrador, datos: DatosAlta | null, equipo: EquipoOpcion): Borrador => {
  if (b.equipos.some((e) => e.id === equipo._id)) return { ...b, equipos: b.equipos.filter((e) => e.id !== equipo._id) };
  // En una liga que ya existe lo dice el backend; en una nueva entran directo los afiliados.
  const directo = datos ? datos.equipos.some((e) => e._id === equipo._id) : !!equipo.afiliado;
  const previa = b.formato === 'repetir' ? datos?.anterior?.equipos.find((e) => e.equipo === equipo._id)?.zona ?? null : null;
  // Un equipo nuevo entra por la última división; en grupos, por el que tiene lugar.
  const zona = previa ?? (tipoInicial(b, datos) === 'liga' ? b.zonas[b.zonas.length - 1] ?? null : null);
  const nuevo: EquipoElegido = { id: equipo._id, nombre: equipo.nombre, escudo: equipo.escudo, zona, directo };
  return { ...b, equipos: repartir([...b.equipos, nuevo], b.zonas) };
};

/** Qué falta para pasar de este paso, dicho para la persona. null = se puede seguir. */
export const queFalta = (paso: Paso, b: Borrador, datos: DatosAlta | null, organizacion: string): string | null => {
  switch (paso) {
    case 'que':
      return b.ligaId === undefined ? 'Elegí una opción para seguir.' : null;
    case 'cuando': {
      const { nombre, fechaInicio, fechaFin } = b.temporada;
      const limpio = nombre.trim();
      if (!limpio) return 'Ponele un nombre a la temporada.';
      if (datos?.temporadas.some((t) => t.trim().toLowerCase() === limpio.toLowerCase())) return `Ya hay una temporada "${limpio}". Usá otro nombre.`;
      if (!fechaInicio) return 'Elegí qué día empieza.';
      return fechaFin && fechaFin < fechaInicio ? 'No puede terminar antes de empezar.' : null;
    }
    case 'como':
      return b.formato ? null : 'Elegí cómo se juega.';
    default:
      return null;
  }
};

/** Hasta qué paso se puede ir: un link o el "atrás" del navegador no saltean uno incompleto. */
export const pasoPermitido = (pedido: string | null, b: Borrador, datos: DatosAlta | null, organizacion: string): Paso => {
  const pasos = PASOS;
  const trabado = pasos.findIndex((p) => queFalta(p, b, datos, organizacion) !== null);
  const tope = trabado === -1 ? pasos.length - 1 : trabado;
  const i = pasos.indexOf(pedido as Paso);
  return pasos[Math.min(i === -1 ? 0 : i, tope)];
};

const pares = (n: number) => (n * (n - 1)) / 2;

/** Partidos que se armarían ahora, o por qué todavía no se puede. Sólo cuentan los que entran directo. */
export const fixturePosible = (b: Borrador, datos: DatosAlta | null): { partidos: number; motivo: string | null } => {
  const tipo = tipoInicial(b, datos);
  const no = (motivo: string) => ({ partidos: 0, motivo });
  const directos = b.equipos.filter((e) => e.directo);
  if (tipo !== 'liga' && tipo !== 'grupo' && tipo !== 'playoff') return no('Los partidos de esta fase se cargan a mano.');
  if (directos.length < 2) return no('Todavía no hay 2 equipos inscriptos: los partidos se arman cuando acepten la invitación.');
  // La llave se arma entera, hasta la final: cada partido elimina a uno.
  if (tipo === 'playoff') return { partidos: directos.length - 1, motivo: null };
  const grupos = b.zonas.length ? b.zonas : [null];
  const cantidades = grupos.map((z) => ({ z, n: directos.filter((e) => e.zona === z).length })).filter((g) => g.n > 0);
  const sola = cantidades.find((g) => g.n === 1);
  if (sola?.z) return no(`En ${etiquetaZona(sola.z, tipo)} hay un solo equipo inscripto: no tendría contra quién jugar.`);
  return { partidos: cantidades.reduce((t, g) => t + pares(g.n), 0), motivo: null };
};

/** Con invitaciones pendientes conviene esperar: si no, esos equipos quedan afuera de los partidos. */
export const armaFixture = (b: Borrador, datos: DatosAlta | null) =>
  fixturePosible(b, datos).motivo === null && (b.fixture ?? b.equipos.every((e) => e.directo));

export const armarPedido = (b: Borrador, datos: DatosAlta | null, organizacion: { id: string; nombre: string }): PedidoAlta => {
  const { nombre, fechaInicio, fechaFin } = b.temporada;
  const clasifican = !preguntaClasificados(b, datos) ? 0 : b.clasifican === 'todos' ? b.equipos.length : b.clasifican;
  return {
    ...(b.ligaId
      ? { competenciaId: b.ligaId }
      : { competencia: { organizacion: organizacion.id, nombre: (b.nueva.nombre ?? '').trim(), modalidad: b.nueva.modalidad, categoria: b.nueva.categoria, tipo: b.nueva.tipo } }),
    temporada: { nombre: nombre.trim(), fechaInicio, ...(fechaFin ? { fechaFin } : {}) },
    ...(b.formato === 'repetir' ? { copiarDe: datos?.anterior?._id } : { formato: b.formato as FormatoLiga }),
    clasifican,
    equipos: b.equipos.map((e) => ({ equipo: e.id, ...(e.zona ? { zona: e.zona } : {}) })),
    generarFixture: armaFixture(b, datos),
  };
};
