/**
 * Reglas de ascenso y descenso, sin React ni red: los valores, cómo se dicen y cuántos equipos deja
 * cada división. A dónde va cada equipo lo calcula el backend (movimientosDivision.js).
 */
import type { CubreBaja, BajaEnCurso, DivisionNuevos, EntranNuevos, PromocionEmpatada } from '../../../shared/types/modelos.generado';

export type Reglas = {
  descienden: number; ascienden: number; promocion: number;
  promocionEmpatada: PromocionEmpatada; cubreBaja: CubreBaja; bajaEnCurso: BajaEnCurso;
  entranNuevos: EntranNuevos; divisionNuevos: DivisionNuevos;
};

/** Las mismas que propone el backend. */
export const REGLAS_POR_DEFECTO: Reglas = {
  descienden: 1, ascienden: 1, promocion: 1,
  promocionEmpatada: 'cancha', cubreBaja: 'perdedor_promocion', bajaEnCurso: 'pierde_lo_que_falta',
  entranNuevos: 'cada_torneo', divisionNuevos: 'mas_baja',
};

type Pregunta<K extends keyof Reglas = keyof Reglas> = { [C in K]: { campo: C; titulo: string; opciones: { valor: Reglas[C]; texto: string }[] } }[K];
export const PREGUNTAS: Pregunta<Exclude<keyof Reglas, 'descienden' | 'ascienden' | 'promocion'>>[] = [
  { campo: 'promocionEmpatada', titulo: 'Si la promoción termina empatada', opciones: [
    { valor: 'cancha', texto: 'Se desempata en la cancha, según el reglamento' },
    { valor: 'queda_el_de_arriba', texto: 'Se queda el de la división de arriba' },
  ] },
  { campo: 'cubreBaja', titulo: 'Si se bajan más equipos de los que descienden, el lugar es para', opciones: [
    { valor: 'perdedor_promocion', texto: 'El que perdió la promoción' },
    { valor: 'siguiente_de_abajo', texto: 'El siguiente de la división de abajo' },
    { valor: 'nadie', texto: 'Nadie: la división queda con menos' },
  ] },
  { campo: 'bajaEnCurso', titulo: 'Si un equipo se baja con el torneo empezado', opciones: [
    { valor: 'pierde_lo_que_falta', texto: 'Pierde los partidos que le faltan' },
    { valor: 'anula_sus_partidos', texto: 'No cuenta ninguno de sus partidos' },
    { valor: 'segun_lo_jugado', texto: 'Depende de si jugó la mitad' },
  ] },
  { campo: 'entranNuevos', titulo: 'Los equipos nuevos entran', opciones: [
    { valor: 'cada_torneo', texto: 'Antes de cada torneo' },
    { valor: 'inicio_de_anio', texto: 'Sólo al empezar el año' },
  ] },
  { campo: 'divisionNuevos', titulo: 'Los equipos nuevos van a', opciones: [
    { valor: 'mas_baja', texto: 'La división más baja' },
    { valor: 'organizacion', texto: 'La que elija la organización' },
  ] },
];

const equipos = (n: number) => `${n} ${n === 1 ? 'equipo' : 'equipos'}`;

/** "Baja 1, suben 2 y hay 1 partido de promoción". */
export const resumenReglas = ({ descienden: d, ascienden: s, promocion: p }: Reglas) => {
  if (!d && !s && !p) return 'Nadie cambia de división';
  const partes = [
    d ? `${d === 1 ? 'baja' : 'bajan'} ${d}` : 'no baja nadie directo',
    s ? `${s === 1 ? 'sube' : 'suben'} ${s}` : 'no sube nadie directo',
    p ? `${p === 1 ? 'hay 1 partido' : `hay ${p} partidos`} de promoción` : 'no hay promoción',
  ];
  const texto = `${partes[0]}, ${partes[1]} y ${partes[2]}`;
  return texto[0].toUpperCase() + texto.slice(1);
};

/** Cuántos equipos quedan en cada división, de arriba hacia abajo. La promoción no cambia el tamaño. */
export const tamanosDespues = ({ descienden, ascienden }: Reglas, tamanos: number[]) =>
  tamanos.map((n, i) => n + (tamanos.length < 2 ? 0 : i === 0 ? ascienden - descienden : i === tamanos.length - 1 ? descienden - ascienden : 0));

export type Tamano = { nombre: string; equipos: number };

/** "A pasa de 5 a 6 equipos y B de 7 a 6". Sin equipos cargados, dice la diferencia. */
export const efecto = (reglas: Reglas, divisiones: Tamano[]): string => {
  if (divisiones.length < 2) return '';
  const diferencia = reglas.ascienden - reglas.descienden;
  if (!diferencia) return 'Cada división queda con la misma cantidad de equipos.';
  const primera = divisiones[0];
  const ultima = divisiones[divisiones.length - 1];
  if (divisiones.some((d) => !d.equipos)) {
    const [gana, pierde] = diferencia > 0 ? [primera, ultima] : [ultima, primera];
    return `${gana.nombre} pasa a tener ${equipos(Math.abs(diferencia))} más y ${pierde.nombre}, ${equipos(Math.abs(diferencia))} menos.`;
  }
  const despues = tamanosDespues(reglas, divisiones.map((d) => d.equipos));
  return `${primera.nombre} pasa de ${primera.equipos} a ${equipos(despues[0])} y ${ultima.nombre} de ${ultima.equipos} a ${despues[despues.length - 1]}.`;
};

/** Los mismos topes que el backend. null = alcanzan, o todavía no hay equipos para saberlo. */
export const noAlcanzan = ({ descienden, ascienden, promocion }: Reglas, divisiones: Tamano[]): string | null => {
  if (divisiones.length < 2) return null;
  const mal = divisiones.find(({ equipos: n }, i) => {
    const ultima = i === divisiones.length - 1;
    const salen = (ultima ? 0 : descienden + promocion) + (i ? ascienden + promocion : 0);
    return n > 0 && (ultima ? salen > n : salen >= n);
  });
  return mal ? `${mal.nombre} tiene ${equipos(mal.equipos)}: no alcanzan para tantos ascensos, descensos y promociones.` : null;
};
