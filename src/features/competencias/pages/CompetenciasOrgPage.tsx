import { useEffect, useState } from 'react';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { Link } from 'react-router-dom';
import { BTN_PRI, CAMPO, SELECTOR } from '../../jornadas/estilos';
import { agrupar, esLod } from '../agrupar';
import { useFiltrosURL } from '../../../shared/hooks/useFiltrosURL';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import {
  listCompetenciasByOrganizacion,
  BackendCompetencia,
} from '../services/competenciasService';

const CompetenciasOrgPage = () => {
  const { organizacionSeleccionada } = useOrganizacion();
  const permisos = organizacionSeleccionada?.permisos;
  const [competencias, setCompetencias] = useState<BackendCompetencia[]>([]);
  const [loading, setLoading] = useState(false);
  // Búsqueda, estado y página en la URL: volver desde una competencia mantiene la lista como estaba.
  const filtros = useFiltrosURL<'q' | 'estado' | 'page'>();
  const busqueda = filtros.get('q');
  const estado = filtros.get('estado');
  const page = Math.max(1, Number(filtros.get('page')) || 1);
  const setPage = (n: number) => filtros.set({ page: n > 1 ? n : null });
  const pageSize = 8;

  const refresh = async (orgId: string) => {
    setLoading(true);
    try {
      const data = await listCompetenciasByOrganizacion(orgId);
      setCompetencias(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const orgId = organizacionSeleccionada?.id;
    if (!orgId) {
      setCompetencias([]);
      return;
    }
    void refresh(orgId);
  }, [organizacionSeleccionada?.id]);

  if (!organizacionSeleccionada || !permisos) {
    return <SinOrganizacion />;
  }

  const puedeArmar = permisos.creaCompetencias || competencias.some((c) => permisos.gestiona(c._id));

  return (
    <div className="-my-3 space-y-3 sm:-my-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 text-xl font-semibold text-slate-900 sm:text-2xl">Competencias</h1>
        {puedeArmar ? <Link to="/competencias/nueva" className={`${BTN_PRI} shrink-0`}>Crear competencia</Link> : null}
      </header>

      {competencias.length > 4 || busqueda || estado ? (
        <div className="flex gap-2">
          <input type="search" aria-label="Buscar competencia" placeholder="Buscar" className={`${CAMPO} min-w-0 flex-1`} value={busqueda} onChange={(e) => filtros.set({ q: e.target.value, page: null })} />
          <select aria-label="Estado" className={`${SELECTOR} min-w-0 flex-1 sm:flex-none`} value={estado} onChange={(e) => filtros.set({ estado: e.target.value, page: null })}>
            <option value="">Todas</option>
            <option value="en_creacion">En creación</option>
            <option value="programada">Programadas</option>
            <option value="en_curso">En curso</option>
            <option value="finalizada">Finalizadas</option>
            <option value="cancelada">Canceladas</option>
          </select>
        </div>
      ) : null}

      <section className="space-y-4">
        {loading ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : (
          (() => {
            const term = busqueda.trim().toLowerCase();
            const filtradas = competencias.filter((c) => {
              if (!permisos.ve(c._id)) return false;
              const matchTexto = term ? ((c.nombre ?? '').toLowerCase().includes(term) || (c.certamen?.nombre ?? '').toLowerCase().includes(term) || (c.descripcion ?? '').toLowerCase().includes(term)) : true;
              const matchEstado = estado ? (c.estado === estado) : true;
              return matchTexto && matchEstado;
            });
            const grupos = agrupar(filtradas);
            // Sobre todas, no sobre las filtradas: la búsqueda puede esconder una categoría sin ranking.
            const lods = new Set(agrupar(competencias).filter(esLod).map((g) => g.id));
            const total = grupos.length;
            const totalPages = Math.max(1, Math.ceil(total / pageSize));
            const currentPage = Math.min(page, totalPages);
            const start = (currentPage - 1) * pageSize;
            const pageItems = grupos.slice(start, start + pageSize);
            return (
              <>
                {total === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-600">
                    {busqueda || estado ? 'Ninguna coincide con la búsqueda.' : permisos.creaCompetencias
                      ? 'Todavía no hay competencias. Tocá «Crear competencia» y te guiamos paso a paso: puede ser una liga, un torneo o una LoD.'
                      : 'No hay competencias para mostrar.'}
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {pageItems.map(({ id, nombre, esGrupo, categorias: [c, ...resto] }) => (esGrupo || lods.has(id) ? (
                      <article key={id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
                        <div className="flex flex-wrap items-center justify-between gap-x-3">
                          <h2 className="text-base font-semibold text-slate-900">{nombre}</h2>
                          {lods.has(id) ? (permisos.creaCompetencias ? (
                            <Link to={`/competencias/lod?${esGrupo ? 'certamen' : 'competencia'}=${id}`} aria-label={`Sumar modalidad a ${nombre}`} className="inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-brand-700 hover:underline">
                              Sumar modalidad
                            </Link>
                          ) : null) : puedeArmar ? (
                            <Link to={`/competencias/edicion?certamen=${id}`} aria-label={`Armar otra edición de ${nombre}`} className="inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-brand-700 hover:underline">
                              Armar otra edición
                            </Link>
                          ) : null}
                        </div>
                        <ul className="mt-1 grid grid-cols-2 gap-2">
                          {[c, ...resto].map((k) => (
                            <li key={k._id}>
                              <Link to={`/competencias/${k._id}`} className="flex min-h-[2.75rem] items-center rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-900 hover:bg-slate-50">
                                {k.modalidad} {k.categoria}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </article>
                    ) : (
                      <Link key={id} to={`/competencias/${c._id}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card hover:bg-slate-50">
                        <h2 className="text-base font-semibold text-slate-900">{nombre}</h2>
                        <p className="mt-1 text-sm text-slate-600">{c.modalidad ?? '—'} · {c.categoria ?? '—'}</p>
                        <p className="text-xs text-slate-600">Estado: {c.estado ?? '—'}</p>
                      </Link>
                    )))}
                  </div>
                )}
                {total > 0 && !lods.size && !busqueda && !estado && permisos.creaCompetencias ? (
                  <section className="rounded-2xl border border-dashed border-slate-300 px-4 py-3">
                    <h2 className="text-sm font-semibold text-slate-900">También podés tener tu LoD</h2>
                    <p className="mt-0.5 text-sm text-slate-600">Partidos abiertos: va cada jugador por su cuenta, los equipos se arman en el día y hay ranking de jugadores.</p>
                    <Link to="/competencias/lod" className="inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-brand-700 hover:underline">Crear una LoD</Link>
                  </section>
                ) : null}
                {total > pageSize ? (
                  <div className="flex items-center justify-end gap-2 text-sm">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold disabled:opacity-50"
                      onClick={() => setPage(currentPage - 1)}
                    >
                      Anterior
                    </button>
                    <span className="text-slate-500">Página {currentPage} de {totalPages}</span>
                    <button
                      type="button"
                      disabled={currentPage === totalPages}
                      className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold disabled:opacity-50"
                      onClick={() => setPage(currentPage + 1)}
                    >
                      Siguiente
                    </button>
                  </div>
                ) : null}
              </>
            );
          })()
        )}
      </section>
    </div>
  );
};

export default CompetenciasOrgPage;
