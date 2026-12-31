import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SinOrganizacion from '../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../app/providers/OrganizacionContext';
import FormularioJornada from './FormularioJornada';
import { BTN_PRI, TARJETA } from './estilos';
import { crearJornada, listarJornadas, type ListaJornadas, type ResumenJornada } from './jornadasService';

const cuando = (j: ResumenJornada) => {
  const texto = new Date(j.fechaInicio).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
const partidos = (n: number) => `${n} ${n === 1 ? 'partido' : 'partidos'}`;

const Fila = ({ j }: { j: ResumenJornada }) => (
  <li>
    <Link to={`/jornadas/${j._id}`} className={`${TARJETA} block space-y-1 text-sm hover:border-brand-300`}>
      <p className="break-words text-base font-semibold text-slate-900">{j.nombre}</p>
      <p className="text-slate-700">{[cuando(j), j.lugar || 'Sede a confirmar'].join(' · ')}</p>
      <p className="text-slate-600">{j.partidos ? `${partidos(j.partidos)}: ${j.categorias.map((c) => `${c.cantidad} ${c.nombre}`).join(', ')}` : 'Todavía sin partidos'}</p>
      {j.jugados > 0 && <p className="text-slate-600">{j.jugados} de {j.partidos} con resultado</p>}
      {j.sinPrincipal > 0 && <p className="font-medium text-amber-800">{partidos(j.sinPrincipal)} sin árbitro principal</p>}
    </Link>
  </li>
);

/** Los días de cancha de la organización, con partidos de cualquiera de sus ligas. */
export default function JornadasPage() {
  const { organizacionSeleccionada } = useOrganizacion();
  const organizacionId = organizacionSeleccionada?.id;
  const navigate = useNavigate();
  const [datos, setDatos] = useState<ListaJornadas | null>(null);
  const [error, setError] = useState('');
  const [creando, setCreando] = useState(false);

  const cargar = useCallback(async () => {
    if (!organizacionId) return;
    try {
      setDatos(await listarJornadas(organizacionId));
      setError('');
    } catch (e) {
      setError((e as Error)?.message || 'No pudimos cargar las jornadas.');
    }
  }, [organizacionId]);
  useEffect(() => { setDatos(null); void cargar(); }, [cargar]);

  const [proximas, pasadas] = useMemo(() => {
    const todas = datos?.jornadas ?? [];
    const futura = (j: ResumenJornada) => +new Date(j.fechaFin) >= Date.now();
    return [todas.filter(futura).reverse(), todas.filter((j) => !futura(j))];
  }, [datos]);

  if (!organizacionId) return <SinOrganizacion />;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-900">Jornadas</h1>
          <p className="text-sm text-slate-600">Armá el día completo: partidos de todas tus ligas, con sede, cancha, hora y árbitros.</p>
        </div>
        {datos && <button type="button" className={BTN_PRI} onClick={() => setCreando(true)}>Nueva jornada</button>}
      </header>
      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error} <button type="button" onClick={() => void cargar()} className="font-semibold underline">Reintentar</button>
        </p>
      )}
      {!datos && !error && <p role="status" className="text-sm text-slate-600">Cargando jornadas…</p>}
      {datos && (
        <>
          {datos.sinFecha + datos.atrasados > 0 && (
            <p className="text-sm text-slate-700">
              Por programar: {partidos(datos.sinFecha)} sin fecha
              {datos.atrasados > 0 && <> y <strong className="font-semibold text-amber-800">{partidos(datos.atrasados)} que {datos.atrasados === 1 ? 'quedó pendiente' : 'quedaron pendientes'}</strong></>}.
            </p>
          )}
          {proximas.length > 0 ? <ul className="space-y-3">{proximas.map((j) => <Fila key={j._id} j={j} />)}</ul> : (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-600">No hay jornadas por venir. Creá una y elegí qué partidos se juegan.</p>
          )}
          {pasadas.length > 0 && (
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-slate-700">Ya pasaron ({pasadas.length})</summary>
              <ul className="space-y-3">{pasadas.map((j) => <Fila key={j._id} j={j} />)}</ul>
            </details>
          )}
        </>
      )}
      {creando && (
        <FormularioJornada
          organizacionId={organizacionId}
          jornada={null}
          nombreInicial={datos?.jornadas[0]?.nombre || `Jornada de ${organizacionSeleccionada?.nombre ?? 'liga'}`.slice(0, 100)}
          onCerrar={() => setCreando(false)}
          onGuardar={async (d) => { const { _id } = await crearJornada(organizacionId, d); navigate(`/jornadas/${_id}`); }}
        />
      )}
    </div>
  );
}
