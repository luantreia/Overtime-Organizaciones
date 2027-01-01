import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { Tabs } from 'overtime-kit';
import SinOrganizacion from '../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../app/providers/OrganizacionContext';
import { TARJETA } from '../jornadas/estilos';
import DatosEquipo from './DatosEquipo';
import EntrenamientosEquipo from './EntrenamientosEquipo';
import PlantelEquipo from './PlantelEquipo';
import { listarEquipos, type EquipoGestionado } from './gestionEquiposService';

type Pestana = 'plantel' | 'entrenamientos' | 'datos';
const PESTANAS: { id: Pestana; label: string }[] = [
  { id: 'plantel', label: 'Plantel' },
  { id: 'entrenamientos', label: 'Entrenamientos' },
  { id: 'datos', label: 'Datos' },
];
const cuantos = (n: number) => (n === 1 ? '1 jugador' : `${n} jugadores`);

const Escudo = ({ equipo }: { equipo: EquipoGestionado }) => (equipo.escudo
  ? <img src={equipo.escudo} alt="" className="h-10 w-10 shrink-0 rounded-lg object-contain" />
  : <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-600">{equipo.nombre.slice(0, 2).toUpperCase()}</span>);

/** Los equipos que administra la organización: porque le dieron permiso, o porque no tienen a nadie. */
export default function EquiposPage() {
  const { organizacionSeleccionada } = useOrganizacion();
  const organizacionId = organizacionSeleccionada?.id;
  const [params, setParams] = useSearchParams();
  const [equipos, setEquipos] = useState<EquipoGestionado[] | null>(null);
  const [error, setError] = useState('');
  const [pestana, setPestana] = useState<Pestana>('plantel');
  // Si cambia de organización mientras carga, esa respuesta ya no vale.
  const actual = useRef(organizacionId);
  actual.current = organizacionId;

  const cargar = useCallback(async () => {
    if (!organizacionId) return;
    try {
      const lista = await listarEquipos(organizacionId);
      if (actual.current !== organizacionId) return;
      setEquipos(lista);
      setError('');
    } catch (e) {
      if (actual.current === organizacionId) setError((e as Error)?.message || 'No pudimos cargar los equipos.');
    }
  }, [organizacionId]);
  useEffect(() => {
    setEquipos(null);
    setError('');
    void cargar();
  }, [cargar]);

  if (!organizacionId) return <SinOrganizacion />;
  const elegido = equipos?.find((e) => e._id === params.get('equipo'));

  if (elegido) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => { setParams({}); setPestana('plantel'); }} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700">
          <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />Equipos
        </button>
        <header className="flex items-center gap-3">
          <Escudo equipo={elegido} />
          <h1 className="min-w-0 break-words text-2xl font-semibold text-slate-900">{elegido.nombre}</h1>
        </header>
        <Tabs aria-label="Secciones del equipo" variante="segmentado" fullWidth items={PESTANAS} value={pestana} onChange={setPestana} className="[&>button]:min-h-11" />
        <div className={TARJETA}>
          {pestana === 'plantel' ? <PlantelEquipo key={elegido._id} equipoId={elegido._id} onCambio={() => void cargar()} /> : null}
          {pestana === 'entrenamientos' ? <EntrenamientosEquipo key={elegido._id} equipoId={elegido._id} /> : null}
          {pestana === 'datos' ? <DatosEquipo key={elegido._id} equipo={elegido} onGuardado={() => void cargar()} /> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Equipos</h1>
        <p className="mt-1 text-sm text-slate-600">Los que administra tu organización: datos, plantel y entrenamientos.</p>
      </header>
      {error ? (
        <p role="alert" className="text-sm text-slate-700">{error} <button type="button" onClick={() => void cargar()} className="min-h-11 font-semibold text-brand-700 underline">Reintentar</button></p>
      ) : !equipos ? <p role="status" className="text-sm text-slate-600">Cargando equipos…</p> : equipos.length === 0 ? (
        <div className={TARJETA}>
          <p className="text-sm text-slate-700">Todavía no administrás ningún equipo.</p>
          <p className="mt-1 text-sm text-slate-600">
            Si el equipo tiene administrador, el permiso lo da él desde Overtime DT: Equipo, Datos, Afiliaciones. Primero tiene que estar afiliado: lo invitás desde <Link to="/organizacion" className="font-semibold text-brand-700 underline">Organización</Link>. Si no lo administra nadie, pedíselo a Overtime.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {equipos.map((e) => (
            <li key={e._id}>
              <button type="button" onClick={() => setParams({ equipo: e._id })} className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-card hover:bg-slate-50">
                <Escudo equipo={e} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">{e.nombre}</span>
                  <span className="block text-xs text-slate-600">{cuantos(e.jugadores)}{e.sinAdmin ? ' · Sin administrador' : ''}</span>
                </span>
                <ChevronRightIcon className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
