import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useConfirm, useToast } from '../../../shared/components/Toast/ToastProvider';
import { textoLugar } from '../../../shared/features/sedes/SelectorSede';
import { PUBLIC_URL } from '../../../shared/utils/publicUrl';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { SedeService } from '../../sedes/services/sedeService';
import FormularioActividad from '../components/FormularioActividad';
import { DIAS, TIPOS, actualizar, eliminar, listar, type Actividad } from '../services/actividadesService';

const FECHA: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
const cuando = (a: Actividad) =>
  a.semanal
    ? `Todos los ${DIAS.find((d) => d.valor === a.diaSemana)?.plural}, ${a.horaInicio} a ${a.horaFin}`
    : new Date(a.fechaInicio).toLocaleString('es-AR', FECHA);

const BOTON = 'min-h-[44px] rounded-lg px-3 text-sm font-semibold disabled:opacity-50';
const ordenDia = (a: Actividad) => (a.semanal ? DIAS.findIndex((d) => d.valor === a.diaSemana) : 0);

/** Lo que la organización ofrece además de sus competencias: lo de todas las semanas y lo de un día. */
export default function ActividadesOrgPage() {
  const { organizacionSeleccionada: org } = useOrganizacion();
  const orgId = org?.id ?? '';
  const puede = !org?.permisos || org.permisos.creaCompetencias;
  const { addToast } = useToast();
  const confirm = useConfirm();
  // De qué organización es lo cargado: al cambiar de organización no se muestra lo de la anterior.
  const [cargado, setCargado] = useState<{ org: string; items: Actividad[] } | null>(null);
  const [error, setError] = useState(false);
  const [sedes, setSedes] = useState<Record<string, string>>({});
  const [edicion, setEdicion] = useState<{ actividad: Actividad | null } | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const vigente = useRef(orgId);
  vigente.current = orgId;

  const cargar = useCallback(async () => {
    if (!orgId || !puede) return;
    try {
      const { unicas, semanales } = await listar(orgId);
      if (vigente.current !== orgId) return;
      setCargado({
        org: orgId,
        items: [...semanales.map((a) => ({ ...a, semanal: true as const })), // Las jornadas se arman en su propia pantalla, con sus partidos.
          ...unicas.filter((a) => a.tipo !== 'jornada').map((a) => ({ ...a, semanal: false as const }))],
      });
      setError(false);
    } catch {
      if (vigente.current === orgId) setError(true);
    }
  }, [orgId, puede]);

  useEffect(() => {
    setEdicion(null);
    setError(false);
    void cargar();
  }, [cargar]);
  useEffect(() => {
    SedeService.getAll().then((s) => setSedes(Object.fromEntries(s.map((x) => [x.id, x.nombre])))).catch(() => undefined);
  }, []);

  const items = cargado?.org === orgId ? cargado.items : null;
  const grupos = useMemo(() => {
    const ahora = Date.now();
    const semanales = (items ?? []).filter((a) => a.semanal)
      .sort((a, b) => ordenDia(a) - ordenDia(b) || (a.semanal && b.semanal ? a.horaInicio.localeCompare(b.horaInicio) : 0));
    const unicas = (items ?? []).flatMap((a) => (a.semanal ? [] : [a])).sort((a, b) => +new Date(a.fechaInicio) - +new Date(b.fechaInicio));
    return {
      semanales,
      proximas: unicas.filter((a) => +new Date(a.fechaFin) >= ahora),
      pasadas: unicas.filter((a) => +new Date(a.fechaFin) < ahora).reverse(),
    };
  }, [items]);

  if (!org) return <SinOrganizacion />;
  if (!puede) return <p className="text-sm text-slate-700">Las actividades las carga quien administra {org.nombre}.</p>;

  const accion = async (a: Actividad, hacer: () => Promise<unknown>, listo: string) => {
    setOcupada(a._id);
    try {
      await hacer();
      addToast({ type: 'success', title: 'Listo', message: listo });
      await cargar();
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: (e as Error)?.message || 'Probá de nuevo.' });
    } finally {
      setOcupada(null);
    }
  };

  const borrar = async (a: Actividad) => {
    const ok = await confirm({
      title: 'Eliminar actividad',
      message: a.semanal && a.activa
        ? `"${a.nombre}" se borra para siempre. Si es sólo por un tiempo, conviene pausarla.`
        : `"${a.nombre}" se borra para siempre.`,
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (ok) await accion(a, () => eliminar(a.semanal, a._id), 'Actividad eliminada');
  };

  const fila = (a: Actividad) => {
    const lugar = a.sede ? sedes[a.sede] : textoLugar({ ubicacion: a.ubicacion });
    const pausada = a.semanal && !a.activa;
    return (
      <li key={a._id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
        <div className="min-w-0 flex-1 basis-60">
          <p className="break-words text-sm font-semibold text-slate-900">
            {a.nombre}
            {pausada && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Pausada</span>}
            {!a.visibilidadPublica && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Oculta</span>}
          </p>
          <p className="text-sm text-slate-700 first-letter:uppercase">{cuando(a)}</p>
          <p className="break-words text-xs text-slate-600">{[TIPOS.find((t) => t.valor === a.tipo)?.texto, lugar || 'Lugar a confirmar'].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="-mx-3 flex sm:mx-0">
          <button type="button" aria-label={`Editar ${a.nombre}`} disabled={ocupada === a._id} onClick={() => setEdicion({ actividad: a })} className={`${BOTON} text-brand-700 hover:bg-brand-50`}>Editar</button>
          {a.semanal && (
            <button
              type="button"
              aria-label={`${pausada ? 'Reanudar' : 'Pausar'} ${a.nombre}`}
              disabled={ocupada === a._id}
              onClick={() => void accion(a, () => actualizar(true, a._id, { activa: pausada }), pausada ? 'Vuelve a mostrarse' : 'Pausada: deja de mostrarse hasta que la reanudes')}
              className={`${BOTON} text-slate-700 hover:bg-slate-100`}
            >
              {pausada ? 'Reanudar' : 'Pausar'}
            </button>
          )}
          <button type="button" aria-label={`Eliminar ${a.nombre}`} disabled={ocupada === a._id} onClick={() => void borrar(a)} className={`${BOTON} text-red-700 hover:bg-red-50`}>Eliminar</button>
        </div>
      </li>
    );
  };

  const lista = (as: Actividad[]) => <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">{as.map(fila)}</ul>;
  const grupo = (titulo: string, as: Actividad[]) =>
    as.length > 0 && (
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
        {lista(as)}
      </section>
    );

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-900">Actividades</h1>
          <p className="text-sm text-slate-600">
            Recreativos, talleres y eventos de {org.nombre}. Se ven en{' '}
            <a href={`${PUBLIC_URL}/organizaciones/${orgId}`} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">tu página pública</a>. Los días de partidos se arman en <Link to="/jornadas" className="font-semibold text-brand-700 underline">Jornadas</Link>.
          </p>
        </div>
        <button type="button" onClick={() => setEdicion({ actividad: null })} className={`${BOTON} w-full bg-brand-600 text-white hover:bg-brand-700 sm:w-auto sm:px-5`}>
          Nueva actividad
        </button>
      </header>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          No pudimos cargar las actividades.
          <button type="button" onClick={() => void cargar()} className={`${BOTON} text-red-800 underline`}>Reintentar</button>
        </div>
      )}
      {!items && !error && <p role="status" className="text-sm text-slate-600">Cargando actividades…</p>}
      {items?.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-600">
          Todavía no cargaste ninguna. Empezá por la que hacen todas las semanas.
        </p>
      )}
      {grupo('Todas las semanas', grupos.semanales)}
      {grupo('Próximas fechas', grupos.proximas)}
      {grupos.pasadas.length > 0 && (
        <details>
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-slate-700">Ya pasaron ({grupos.pasadas.length})</summary>
          {lista(grupos.pasadas)}
        </details>
      )}

      {edicion && (
        <FormularioActividad
          organizacionId={orgId}
          actividad={edicion.actividad}
          onCerrar={() => setEdicion(null)}
          onGuardada={() => {
            addToast({ type: 'success', title: 'Listo', message: edicion.actividad ? 'Guardaste los cambios' : 'Actividad creada' });
            setEdicion(null);
            void cargar();
          }}
        />
      )}
    </section>
  );
}
