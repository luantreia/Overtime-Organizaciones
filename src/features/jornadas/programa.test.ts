import type { PartidoJornada } from './jornadasService';
import { acomodar, agregar, choquesDe, elegirProximos, filasDe, impedimento, textoPrograma, viaje, type Fila } from './programa';

const lugares = [{ sede: 'L', ubicacion: 'Lamadrid', canchas: ['1', '2'] }, { sede: 'M', ubicacion: 'Morán', canchas: ['Única'] }];
const jornada = { _id: 'j', nombre: 'Jornada de Liga', fechaInicio: new Date('2027-03-06T10:00:00').toISOString(), fechaFin: '', lugares, minutosPorPartido: 40, revision: 0, sinAvisar: 0, avisadaEn: null };
const ctx = { jornada, ocupado: [] as PartidoJornada[] };
const p = (local: string, visitante: string, extra: Partial<PartidoJornada> = {}): PartidoJornada => ({
  _id: `${local}${visitante}${extra.competencia?.modalidad ?? ''}`, fecha: jornada.fechaInicio, estado: 'programado', marcador: [0, 0], local: { _id: local, nombre: local }, visitante: { _id: visitante, nombre: visitante },
  competencia: { _id: 'c', nombre: 'Liga', modalidad: 'Foam', categoria: 'Masculino' }, temporada: null, fase: null, etapa: null, numeroFecha: null, grupo: null, cancha: null, sede: null, ubicacion: '',
  propio: true, motivo: 'sin_fecha', enJornada: null, personas: [], arbitran: [], ...extra,
});
const ana = { usuarioId: 'ana', nombre: 'Ana', rol: 'arbitro' as const, puesto: 'Árbitro principal', equipo: null };
const fila = (partido: PartidoJornada, minuto: number, lugar = 0, cancha: string | null = '1'): Fila => ({ partido, minuto, lugar, cancha });
const textos = (filas: Fila[], id: string, c = ctx) => (choquesDe(filas, c).get(id) ?? []).map((x) => `${x.grave ? '!' : ''}${x.texto}`);

it('reparte en las canchas de la sede sin que nadie juegue dos a la vez ni, si se puede, seguidos', () => {
  const todos = [p('A', 'B'), p('A', 'C'), p('B', 'C'), p('D', 'E'), p('D', 'F'), p('E', 'F')];
  const sumados = todos.reduce<Fila[]>((fs, x) => agregar(fs, x, 0, ctx), []);
  const listos = acomodar(sumados, ctx);
  expect(listos).toHaveLength(6);
  expect([...choquesDe(listos, ctx).values()].flat().filter((c) => c.grave)).toEqual([]);
  expect(Math.min(...listos.map((f) => f.minuto))).toBe(600);
  const cuatro = acomodar([p('A', 'B'), p('A', 'C'), p('D', 'E'), p('F', 'G')].map((x) => fila(x, 600)), { ...ctx, jornada: { ...jornada, lugares: [{ ...lugares[0], canchas: ['1'] }] } });
  expect(choquesDe(cuatro, ctx).size).toBe(0);
});

it('marca lo que se pisa: cancha, equipo y árbitro', () => {
  expect(textos([fila(p('A', 'B'), 600), fila(p('C', 'D'), 620)], 'AB')).toEqual(['!La cancha está ocupada por C vs D (10:20)']);
  expect(textos([fila(p('A', 'B'), 600), fila(p('A', 'D'), 600, 0, '2')], 'AB')).toEqual(['!A juega a la vez A vs D (10:00)']);
  expect(textos([fila(p('A', 'B'), 600), fila(p('A', 'D'), 640)], 'AB')).toEqual(['A juega dos seguidos']);
  const lejos = [fila(p('A', 'B', { personas: [ana], arbitran: [{ _id: 'C', nombre: 'C', pide: 1, anotados: 0 }] }), 600), fila(p('C', 'D', { personas: [ana] }), 900, 1, 'Única')];
  expect(textos(lejos, 'AB')).toEqual(['C también juega en otra sede', 'Ana también arbitra en otra sede']);
  expect(textos([lejos[0], { ...lejos[1], minuto: 600 }], 'AB')).toEqual(['!Ana también arbitra C vs D (10:00, Morán)', 'C arbitra acá mientras juega otro partido']);
  const otro = { ...p('A', 'X'), sede: 'L', cancha: '2' };
  expect(textos([fila(p('A', 'B'), 600)], 'AB', { jornada, ocupado: [otro] })).toEqual(['!A juega A vs X a las 10:00, fuera de esta jornada']);
});

it('avisa si en la sede hay una actividad a esa hora', () => {
  const en = (dia: string, hora: string) => new Date(`2027-03-${dia}T${hora}:00`).toISOString();
  const con = { ...ctx, actividades: [
    { nombre: 'Sábado LoD', sede: 'M', fechaInicio: en('06', '19:30'), fechaFin: en('06', '21:00') },
    { nombre: null, sede: 'L', fechaInicio: en('06', '23:00'), fechaFin: en('07', '00:30') },
  ] };
  const lod = ['“Sábado LoD” usa la sede de 19:30 a 21:00'];
  const a = (minuto: number, lugar: number) => textos([fila(p('A', 'B'), minuto, lugar)], 'AB', con);
  expect(a(1130, 1)).toEqual([]); // termina justo 19:30
  expect(a(1140, 1)).toEqual(lod);
  expect(a(1259, 1)).toEqual(lod);
  expect(a(1260, 1)).toEqual([]);
  expect(a(1170, 0)).toEqual([]);
  expect(textos([fila(p('A', 'B'), 1170, 1), fila(p('A', 'C'), 1210, 1)], 'AB', con)).toEqual([...lod, 'A juega dos seguidos']);
  expect(a(1450, 0)).toEqual(['Otra actividad usa la sede de 23:00 a 00:30']);
});

it('un equipo puede dividirse entre masculino y femenino, también en dos sedes', () => {
  const de = (categoria: string, local: string, visitante: string, extra: Partial<PartidoJornada> = {}) =>
    p(local, visitante, { _id: `${local}${visitante}${categoria}`, competencia: { _id: categoria, nombre: 'Liga', modalidad: 'Foam', categoria }, ...extra });
  const masc = fila(de('Masculino', 'A', 'B'), 600);
  expect(textos([masc, fila(de('Femenino', 'A', 'C'), 600, 1, 'Única')], 'ABMasculino')).toEqual(['A juega a la vez con otra categoría']);
  expect(textos([masc, fila(de('Femenino', 'A', 'C'), 640, 1, 'Única')], 'ABMasculino')).toEqual([]);
  expect(textos([masc, fila(de('Mixto', 'A', 'C'), 600, 1, 'Única')], 'ABMasculino')).toEqual(['A juega a la vez en otra categoría y puede compartir jugadores']);
  const arbitran = [{ _id: 'E', nombre: 'E', pide: 1, anotados: 0 }];
  expect(textos([fila(de('Masculino', 'A', 'B', { arbitran }), 640), fila(de('Femenino', 'C', 'D', { arbitran }), 640, 1, 'Única')], 'ABMasculino')).toEqual(['E arbitra a la vez en otra sede']);
  // Al acomodar, si hay otro partido para ese turno, no lo divide.
  const uno = { ...ctx, jornada: { ...jornada, lugares: [{ ...lugares[0], canchas: ['1', '2'] }] } };
  const listos = acomodar([de('Masculino', 'A', 'B'), de('Femenino', 'A', 'C'), de('Masculino', 'D', 'E'), de('Masculino', 'F', 'G')].map((x) => fila(x, 600)), uno);
  expect([...choquesDe(listos, uno).values()].flat()).toEqual([]);
});

it('un árbitro toma varios mientras no se pisen', () => {
  const tiene = [fila(p('A', 'B'), 600)];
  expect(impedimento(fila(p('C', 'D'), 640), tiene, 40)).toBeNull();
  expect(impedimento(fila(p('C', 'D'), 620, 0, '2'), tiene, 40)).toBe('Se pisa con A vs B, 10:00');
  expect(impedimento(fila(p('C', 'D'), 600, 1), tiene, 40)).toBe('Se pisa con A vs B, 10:00');
  expect(impedimento(fila(p('C', 'D'), 900, 1), tiene, 40)).toBeNull();
  expect(viaje(fila(p('C', 'D'), 900, 1), tiene, lugares, 40)).toBe('Tiene que viajar: también va a Lamadrid (10:00)');
  expect(viaje(fila(p('C', 'D'), 680, 1), tiene, lugares, 40)).toBe('Va a tener menos de una hora para el viaje: también va a Lamadrid (10:00)');
});

it('los próximos arrancan por los pendientes y reparten entre los equipos', () => {
  const pendientes = [p('A', 'B'), p('A', 'C'), p('A', 'D'), p('B', 'C'), p('B', 'D', { motivo: 'no_jugado' }), p('C', 'D')];
  expect(elegirProximos(pendientes, [], 2).map((x) => x._id)).toEqual(['BD', 'AC']);
  // Con fechas, primero se completa la que sigue.
  const conFecha = [p('A', 'B', { numeroFecha: 2 }), p('C', 'D', { numeroFecha: 1 }), p('A', 'C', { numeroFecha: 3 }), p('B', 'E', { numeroFecha: 1 }), p('A', 'D', { motivo: 'no_jugado', numeroFecha: 3 })];
  expect(elegirProximos(conFecha, [], 4).map((x) => x._id)).toEqual(['AD', 'BE', 'CD', 'AB']);
});

it('arma el texto para mandar, separado por sede', () => {
  const texto = textoPrograma(jornada, [fila(p('C', 'D', { numeroFecha: 2 }), 640, 1, null), fila(p('A', 'B'), 600)]);
  expect(texto).toBe('*Jornada de Liga* · sábado, 6 de marzo\n\n📍 *Lamadrid*\n10:00 · 1 · A vs B (Foam Masculino)\n\n📍 *Morán*\n10:40 · C vs D (Foam Masculino, Fecha 2)');
  const guardado = { ...p('A', 'B'), sede: 'M', cancha: 'Única', fecha: new Date('2027-03-06T21:00:01').toISOString() };
  expect(filasDe({ jornada, programa: [guardado], porJugar: [], hayMas: false, ocupado: [] })[0]).toMatchObject({ minuto: 1260, lugar: 1, cancha: 'Única' });
});
