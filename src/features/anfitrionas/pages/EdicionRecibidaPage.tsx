import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import ConfirmModal from '../../../shared/components/ConfirmModal/ConfirmModal';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { useFiltrosURL } from '../../../shared/hooks/useFiltrosURL';
import type { Partido } from '../../../types';
import { listFasesByTemporada, type BackendFase } from '../../competencias/services';
import PartidosSection from '../../competencias/sections/PartidosSection';
import { getPartidosPorTemporada } from '../../partidos/services/partidoService';
import { getRecibidas, terminarAnfitriona, type EdicionRecibida } from '../anfitrionasService';

/** Los partidos de una edición de otra organización que ésta recibe. */
export default function EdicionRecibidaPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { organizacionSeleccionada } = useOrganizacion();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const filtros = useFiltrosURL<'categoria' | 'fase' | 'estado'>();
  const [edicion, setEdicion] = useState<EdicionRecibida | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [fases, setFases] = useState<BackendFase[]>([]);
  const [bajarse, setBajarse] = useState(false);
  const orgId = organizacionSeleccionada?.id;

  const traer = useCallback(() => {
    if (!orgId) return;
    setError(false);
    getRecibidas(orgId).then((r) => setEdicion(r.ediciones.find((e) => e._id === id) ?? null)).catch(() => setError(true));
  }, [orgId, id]);
  useEffect(() => { setEdicion(undefined); traer(); }, [traer]);

  const temporada = edicion?.temporadas.find((t) => t._id === filtros.get('categoria')) ?? edicion?.temporadas[0];
  const temporadaId = temporada?._id;
  const actual = useRef(temporadaId);
  actual.current = temporadaId;
  const cargarPartidos = useCallback(async () => {
    if (!temporadaId) return;
    try {
      const [lista, suyas] = await Promise.all([getPartidosPorTemporada(temporadaId), listFasesByTemporada(temporadaId)]);
      if (actual.current !== temporadaId) return;
      setPartidos(lista);
      setFases(suyas);
    } catch {
      if (actual.current === temporadaId) addToast({ type: 'error', title: 'No pudimos traer los partidos', message: 'Actualizá la página.' });
    }
  }, [temporadaId, addToast]);
  useEffect(() => { setPartidos([]); setFases([]); void cargarPartidos(); }, [cargarPartidos]);

  if (!organizacionSeleccionada) return <SinOrganizacion />;
  if (error) {
    return <p role="alert" className="text-sm text-slate-700">No pudimos traer esta edición. <button type="button" onClick={traer} className="min-h-[2.75rem] font-semibold text-brand-700 underline">Reintentar</button></p>;
  }
  if (edicion === undefined) return <p role="status" className="text-sm text-slate-600">Cargando…</p>;
  if (!edicion || !temporada) {
    return <p className="text-sm text-slate-700">{organizacionSeleccionada.nombre} no recibe esta edición. <Link to="/dashboard" className="font-semibold text-brand-700 underline">Volver a Inicio</Link></p>;
  }

  const faseId = fases.some((f) => f._id === filtros.get('fase')) ? filtros.get('fase') : '';
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-x-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{edicion.nombre}</h1>
          <p className="text-sm text-slate-600">Son anfitriones. La competencia es de {edicion.duenia.nombre}, que maneja los equipos y el formato.</p>
        </div>
        {organizacionSeleccionada.permisos?.esAdmin && edicion.abierta ? (
          <button type="button" onClick={() => setBajarse(true)} className="min-h-[2.75rem] text-sm font-semibold text-slate-600 hover:text-rose-700">Dejar de ser anfitriones</button>
        ) : null}
      </header>
      {edicion.temporadas.length > 1 ? (
        <nav aria-label="Categorías">
          <ul className="flex flex-wrap gap-2">
            {edicion.temporadas.map((t) => (
              <li key={t._id}>
                <button type="button" aria-pressed={t._id === temporadaId} onClick={() => filtros.set({ categoria: t._id, fase: null })}
                  className={`min-h-[2.75rem] rounded-full px-4 text-sm font-semibold ${t._id === temporadaId ? 'bg-brand-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                  {t.modalidad} {t.categoria}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {!temporada.abierta ? <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">Esta categoría ya terminó: sólo la puede cambiar {edicion.duenia.nombre}.</p> : null}
      <PartidosSection
        anfitriona
        partidos={faseId ? partidos.filter((p) => p.faseId === faseId) : partidos}
        filtroEstado={filtros.get('estado')}
        setFiltroEstado={(v) => filtros.set({ estado: v })}
        temporadas={[]}
        fasesPorTemporada={{ [temporada._id]: fases }}
        selectedTemporadaId={temporada._id}
        selectedFaseId={faseId}
        setSelectedTemporadaId={() => {}}
        setSelectedFaseId={(v) => filtros.set({ fase: v })}
        onRefresh={() => void cargarPartidos()}
        puedeGestionar={temporada.abierta}
        puedeStats={temporada.abierta}
      />
      <ConfirmModal
        isOpen={bajarse}
        title="¿Dejar de ser anfitriones?"
        message={`Ya no van a poder organizar los partidos de ${edicion.nombre}. Le avisamos a ${edicion.duenia.nombre}.`}
        confirmLabel="Dejar de ser anfitriones"
        variant="danger"
        onCancel={() => setBajarse(false)}
        onConfirm={async () => {
          try {
            await terminarAnfitriona(edicion._id);
            addToast({ type: 'success', title: 'Listo', message: `Ya no reciben ${edicion.nombre}.` });
            navigate('/dashboard');
          } catch (e) {
            setBajarse(false);
            addToast({ type: 'error', title: 'No se pudo', message: (e as Error)?.message || 'Probá de nuevo.' });
          }
        }}
      />
    </div>
  );
}
