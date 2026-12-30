import { useEffect, useState } from 'react';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { Link } from 'react-router-dom';
import { agrupar } from '../agrupar';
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
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-slate-900">Competencias</h1>
          <p className="text-sm text-slate-500">Gestioná competencias de {organizacionSeleccionada.nombre}</p>
        </div>
        {puedeArmar ? (
          <Link to="/competencias/nueva" className="inline-flex min-h-[2.75rem] w-full items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 sm:w-auto">
            Armar liga o temporada
          </Link>
        ) : null}
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-card">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 items-end">
          <div className="md:col-span-2">
            <label htmlFor="competenciasorgpage-buscar" className="mb-1 block text-xs font-medium text-slate-600">Buscar</label>
            <input id="competenciasorgpage-buscar"
              placeholder="Nombre o descripción"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              value={busqueda}
              onChange={(e) => filtros.set({ q: e.target.value, page: null })}
            />
          </div>
          <div>
            <label htmlFor="competenciasorgpage-estado" className="mb-1 block text-xs font-medium text-slate-600">Estado</label>
            <select id="competenciasorgpage-estado"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              value={estado}
              onChange={(e) => filtros.set({ estado: e.target.value, page: null })}
            >
              <option value="">Todos los estados</option>
              <option value="en_creacion">En creación</option>
              <option value="programada">Programada</option>
              <option value="en_curso">En curso</option>
              <option value="finalizada">Finalizada</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </div>
          <div className="flex">
            <button 
              type="button" 
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 transition shadow-sm"
              onClick={()=> filtros.set({ q: null, estado: null, page: null })}
            >
              Limpiar filtros
            </button>
          </div>
        </div>
      </section>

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
            const total = grupos.length;
            const totalPages = Math.max(1, Math.ceil(total / pageSize));
            const currentPage = Math.min(page, totalPages);
            const start = (currentPage - 1) * pageSize;
            const pageItems = grupos.slice(start, start + pageSize);
            return (
              <>
                {total === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-600">
                    {permisos.creaCompetencias
                      ? 'Todavía no hay competencias. Tocá «Armar liga o temporada» y te guiamos paso a paso.'
                      : 'No hay competencias para mostrar.'}
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {pageItems.map(({ id, nombre, esGrupo, categorias: [c, ...resto] }) => (esGrupo ? (
                      <article key={id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                        <div className="flex flex-wrap items-center justify-between gap-x-3">
                          <h2 className="text-lg font-semibold text-slate-900">{nombre}</h2>
                          {puedeArmar ? (
                            <Link to={`/competencias/edicion?certamen=${id}`} aria-label={`Armar otra edición de ${nombre}`} className="inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-brand-700 hover:underline">
                              Armar otra edición
                            </Link>
                          ) : null}
                        </div>
                        <ul className="mt-2 grid grid-cols-2 gap-2">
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
                      <Link key={id} to={`/competencias/${c._id}`} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card hover:bg-slate-50">
                        <h2 className="text-lg font-semibold text-slate-900">{nombre}</h2>
                        <p className="mt-1 text-sm text-slate-600">{c.modalidad ?? '—'} · {c.categoria ?? '—'}</p>
                        <p className="text-xs text-slate-600">Estado: {c.estado ?? '—'}</p>
                      </Link>
                    )))}
                  </div>
                )}
                {total > pageSize ? (
                  <div className="flex items-center justify-end gap-2 text-sm">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50"
                      onClick={() => setPage(currentPage - 1)}
                    >
                      Anterior
                    </button>
                    <span className="text-slate-500">Página {currentPage} de {totalPages}</span>
                    <button
                      type="button"
                      disabled={currentPage === totalPages}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-50"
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
