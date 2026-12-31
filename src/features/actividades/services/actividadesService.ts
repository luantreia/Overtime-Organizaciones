import { authFetch } from '../../../shared/utils/authFetch';

export type TipoActividad = 'lod' | 'recreativo' | 'jornada' | 'evento' | 'taller';
export type AbiertoA = 'cualquiera' | 'inscriptos' | 'solo_competencia';

type Comun = {
  nombre: string;
  tipo: TipoActividad;
  sede: string | null;
  ubicacion: string;
  abiertoA: AbiertoA;
  descripcion: string;
  visibilidadPublica: boolean;
};
export type DatosUnica = Comun & { fechaInicio: string; fechaFin: string };
export type DatosSemanal = Comun & { diaSemana: string; horaInicio: string; horaFin: string };
export type Unica = DatosUnica & { _id: string };
export type Semanal = DatosSemanal & { _id: string; activa: boolean };
export type Actividad = ({ semanal: false } & Unica) | ({ semanal: true } & Semanal);

export const TIPOS: { valor: TipoActividad; texto: string }[] = [
  { valor: 'recreativo', texto: 'Recreativo' },
  { valor: 'lod', texto: 'LoD' },
  { valor: 'jornada', texto: 'Jornada' },
  { valor: 'evento', texto: 'Evento' },
  { valor: 'taller', texto: 'Taller' },
];
export const ABIERTO_A: { valor: AbiertoA; texto: string }[] = [
  { valor: 'cualquiera', texto: 'Cualquiera' },
  { valor: 'inscriptos', texto: 'Hay que anotarse antes' },
  { valor: 'solo_competencia', texto: 'Sólo equipos de la competencia' },
];
export const DIAS = [
  { valor: 'lunes', texto: 'Lunes', plural: 'lunes' },
  { valor: 'martes', texto: 'Martes', plural: 'martes' },
  { valor: 'miercoles', texto: 'Miércoles', plural: 'miércoles' },
  { valor: 'jueves', texto: 'Jueves', plural: 'jueves' },
  { valor: 'viernes', texto: 'Viernes', plural: 'viernes' },
  { valor: 'sabado', texto: 'Sábado', plural: 'sábados' },
  { valor: 'domingo', texto: 'Domingo', plural: 'domingos' },
];

const FECHA: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
type ConDia = { semanal: true; diaSemana: string; horaInicio: string; horaFin: string } | { semanal: false; fechaInicio: string };
export const cuando = (a: ConDia) =>
  a.semanal
    ? `Todos los ${DIAS.find((d) => d.valor === a.diaSemana)?.plural}, ${a.horaInicio} a ${a.horaFin}`
    : new Date(a.fechaInicio).toLocaleString('es-AR', FECHA);
export const ordenDia = (a: ConDia) => (a.semanal ? DIAS.findIndex((d) => d.valor === a.diaSemana) : 0);

const RUTA = { unica: '/actividades', semanal: '/actividades-recurrentes' };
const rutaDe = (semanal: boolean) => (semanal ? RUTA.semanal : RUTA.unica);

export const listar = async (organizacion: string) => {
  const [unicas, semanales] = await Promise.all([
    authFetch<Unica[]>(`${RUTA.unica}?organizacion=${organizacion}`),
    authFetch<Semanal[]>(`${RUTA.semanal}?organizacion=${organizacion}`),
  ]);
  return { unicas, semanales };
};
type DeAgenda = { _id: string; nombre: string; tipo: string; ubicacion?: string; sede?: { nombre: string } | null; de: string | null };
type AgendaSemanal = DeAgenda & { diaSemana: string; horaInicio: string; horaFin: string };
type AgendaUnica = DeAgenda & { fechaInicio: string; fechaFin: string };
export type DeAfiliado = ({ semanal: true } & AgendaSemanal) | ({ semanal: false } & AgendaUnica);

/** Lo público de toda la cadena de afiliados. `de` vacío es lo propio, que ya está en la lista de arriba. */
export const deAfiliados = async (organizacion: string): Promise<DeAfiliado[]> => {
  const { semanales, eventos } = await authFetch<{ semanales: AgendaSemanal[]; eventos: AgendaUnica[] }>(`/afiliaciones/agenda?organizacion=${organizacion}`);
  return [...semanales.map((a) => ({ ...a, semanal: true as const })), ...eventos.map((a) => ({ ...a, semanal: false as const }))].filter((a) => a.de);
};
export const crear = (semanal: boolean, organizacion: string, datos: DatosUnica | DatosSemanal) =>
  authFetch(rutaDe(semanal), { method: 'POST', body: { ...datos, organizacion } });
export const actualizar = (semanal: boolean, id: string, datos: Partial<DatosUnica | (DatosSemanal & { activa: boolean })>) =>
  authFetch(`${rutaDe(semanal)}/${id}`, { method: 'PUT', body: datos });
export const eliminar = (semanal: boolean, id: string) => authFetch(`${rutaDe(semanal)}/${id}`, { method: 'DELETE' });
