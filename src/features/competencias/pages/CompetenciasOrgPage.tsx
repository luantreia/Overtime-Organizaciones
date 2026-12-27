import { useEffect, useState } from 'react';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { Link } from 'react-router-dom';
import { useFiltrosURL } from '../../../shared/hooks/useFiltrosURL';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import {
  listCompetenciasByOrganizacion,
  crearCompetencia,
  BackendCompetencia,
  CrearCompetenciaPayload,
} from '../services/competenciasService';

const CompetenciasOrgPage = () => {
  const { organizacionSeleccionada } = useOrganizacion();
  const permisos = organizacionSeleccionada?.permisos;
  const [competencias, setCompetencias] = useState<BackendCompetencia[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<Partial<CrearCompetenciaPayload>>({
    modalidad: 'Foam',
    categoria: 'Mixto',
    tipo: 'liga',
  });
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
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

  const onSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!organizacionSeleccionada?.id || !form.modalidad || !form.categoria || !form.fechaInicio) return;
    setCreating(true);
    try {
      await crearCompetencia({
        organizacion: organizacionSeleccionada.id,
        modalidad: form.modalidad,
        categoria: form.categoria,
        tipo: form.tipo,
        fechaInicio: form.fechaInicio,
        fechaFin: form.fechaFin,
        descripcion: form.descripcion,
      });
      setForm({ modalidad: 'Foam', categoria: 'Mixto', tipo: 'liga' });
      setShowForm(false);
      await refresh(organizacionSeleccionada.id);
    } finally {
      setCreating(false);
    }
  };

  if (!organizacionSeleccionada || !permisos) {
    return <SinOrganizacion />;
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-slate-900">Competencias</h1>
          <p className="text-sm text-slate-500">Gestioná competencias de {organizacionSeleccionada.nombre}</p>
        </div>
        {permisos.creaCompetencias ? (
        <button
          onClick={() => setShowForm(!showForm)}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition shadow-sm ${
            showForm 
              ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' 
              : 'bg-brand-600 text-white hover:bg-brand-700'
          }`}
        >
          {showForm ? '✖ Cancelar' : '➕ Nueva Competencia'}
        </button>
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

      {showForm && (
        <section className="rounded-2xl border border-brand-200 bg-brand-50/30 p-6 shadow-card animate-in fade-in slide-in-from-top-4 duration-300">
          <h2 className="text-lg font-semibold text-slate-900">Crear competencia</h2>
          <form className="mt-4 grid gap-4 md:grid-cols-3" onSubmit={onSubmit}>
            <div>
              <label htmlFor="competenciasorgpage-modalidad" className="mb-1 block text-xs font-medium text-slate-600">Modalidad</label>
              <select id="competenciasorgpage-modalidad"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                value={form.modalidad ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, modalidad: e.target.value as any }))}
                required
              >
                <option value="Foam">Foam</option>
                <option value="Cloth">Cloth</option>
              </select>
            </div>
            <div>
              <label htmlFor="competenciasorgpage-categoria" className="mb-1 block text-xs font-medium text-slate-600">Categoría</label>
              <select id="competenciasorgpage-categoria"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                value={form.categoria ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, categoria: e.target.value as any }))}
                required
              >
                <option value="Masculino">Masculino</option>
                <option value="Femenino">Femenino</option>
                <option value="Mixto">Mixto</option>
                <option value="Libre">Libre</option>
              </select>
            </div>
            <div>
              <label htmlFor="competenciasorgpage-tipo" className="mb-1 block text-xs font-medium text-slate-600">Tipo</label>
              <select id="competenciasorgpage-tipo"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                value={form.tipo ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, tipo: e.target.value as any }))}
              >
                <option value="liga">Liga</option>
                <option value="torneo">Torneo</option>
                <option value="otro">Otro</option>
              </select>
            </div>
            <div>
              <label htmlFor="competenciasorgpage-fecha-inicio" className="mb-1 block text-xs font-medium text-slate-600">Fecha inicio</label>
              <input id="competenciasorgpage-fecha-inicio"
                type="date"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                value={form.fechaInicio ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, fechaInicio: e.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="competenciasorgpage-fecha-fin" className="mb-1 block text-xs font-medium text-slate-600">Fecha fin</label>
              <input id="competenciasorgpage-fecha-fin"
                type="date"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                value={form.fechaFin ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, fechaFin: e.target.value }))}
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="competenciasorgpage-descripcion" className="mb-1 block text-xs font-medium text-slate-600">Descripción</label>
              <textarea id="competenciasorgpage-descripcion"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                rows={2}
                value={form.descripcion ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, descripcion: e.target.value }))}
              />
            </div>
            <div className="md:col-span-3 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
              >
                {creating ? 'Creando…' : 'Crear Competencia'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="space-y-4">
        {loading ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : (
          (() => {
            const term = busqueda.trim().toLowerCase();
            const filtradas = competencias.filter((c) => {
              if (!permisos.ve(c._id)) return false;
              const matchTexto = term ? ((c.nombre ?? '').toLowerCase().includes(term) || (c.descripcion ?? '').toLowerCase().includes(term)) : true;
              const matchEstado = estado ? (c.estado === estado) : true;
              return matchTexto && matchEstado;
            });
            const total = filtradas.length;
            const totalPages = Math.max(1, Math.ceil(total / pageSize));
            const currentPage = Math.min(page, totalPages);
            const start = (currentPage - 1) * pageSize;
            const pageItems = filtradas.slice(start, start + pageSize);
            return (
              <>
                {total === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-600">
                    {permisos.creaCompetencias
                      ? 'Todavía no hay competencias. Creá la primera con el formulario de arriba: después le agregás temporadas, equipos y fases.'
                      : 'No hay competencias para mostrar.'}
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {pageItems.map((c) => (
                      <Link key={c._id} to={`/competencias/${c._id}`} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card hover:bg-slate-50">
                        <h3 className="text-lg font-semibold text-slate-900">{c.nombre ?? 'Competencia'}</h3>
                        <p className="mt-1 text-sm text-slate-600">{c.modalidad ?? '—'} · {c.categoria ?? '—'}</p>
                        <p className="text-xs text-slate-500">Estado: {c.estado ?? '—'}</p>
                      </Link>
                    ))}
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
