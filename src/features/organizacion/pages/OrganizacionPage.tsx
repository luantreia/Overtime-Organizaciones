import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AvisoNueva from '../components/AvisoNueva';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { updateOrganizacion } from '../services/organizacionService';
import { listCompetenciasByOrganizacion } from '../../competencias/services/competenciasService';
import GestionStaff from '../../../shared/features/staff/GestionStaff';
import GestionAfiliaciones from '../../../shared/features/afiliaciones/GestionAfiliaciones';
import type { Competencia } from '../../../shared/features/staff/staffService';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { extraerYoutubeId } from '../../../shared/utils/youtube';

const OrganizacionPage = () => {
  const { organizacionSeleccionada, recargarOrganizaciones } = useOrganizacion();
  const { addToast } = useToast();
  const organizacionId = organizacionSeleccionada?.id;
  const esAdmin = !!organizacionSeleccionada?.permisos.esAdmin;
  // Para elegir cuáles organiza cada organizador.
  const [competencias, setCompetencias] = useState<Competencia[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [form, setForm] = useState({
    nombre: '',
    descripcion: '',
    sitioWeb: '',
    logoUrl: '',
    videoFondoUrl: '',
    redesSociales: {
      instagram: '',
      facebook: '',
      twitter: '',
      tiktok: '',
      youtube: '',
    },
  });

  useEffect(() => {
    if (organizacionSeleccionada) {
      setForm({
        nombre: organizacionSeleccionada.nombre || '',
        descripcion: organizacionSeleccionada.descripcion || '',
        sitioWeb: organizacionSeleccionada.sitioWeb || '',
        logoUrl: organizacionSeleccionada.logoUrl || '',
        videoFondoUrl: organizacionSeleccionada.videoFondoUrl || '',
        redesSociales: {
          instagram: organizacionSeleccionada.redesSociales?.instagram || '',
          facebook: organizacionSeleccionada.redesSociales?.facebook || '',
          twitter: organizacionSeleccionada.redesSociales?.twitter || '',
          tiktok: organizacionSeleccionada.redesSociales?.tiktok || '',
          youtube: organizacionSeleccionada.redesSociales?.youtube || '',
        },
      });
    }
  }, [organizacionSeleccionada]);

  useEffect(() => {
    setCompetencias([]);
    if (!organizacionId || !esAdmin) return;
    let vigente = true;
    listCompetenciasByOrganizacion(organizacionId)
      .then((cs) => {
        if (vigente) setCompetencias(cs.map((c) => ({ _id: c._id, nombre: c.nombre || 'Competencia' })));
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [organizacionId, esAdmin]);

  const videoFondoId = extraerYoutubeId(form.videoFondoUrl);

  const handleSave = async () => {
    if (!organizacionSeleccionada) return;
    setSaving(true);
    try {
      await updateOrganizacion(organizacionSeleccionada.id, form);
      await recargarOrganizaciones();
      setEditMode(false);
      addToast({ type: 'success', title: 'Éxito', message: 'Organización actualizada correctamente' });
    } catch (error) {
      addToast({ type: 'error', title: 'Error', message: (error as Error)?.message || 'No se pudo actualizar la organización' });
    } finally {
      setSaving(false);
    }
  };

  if (!organizacionSeleccionada) {
    return <SinOrganizacion />;
  }

  return (
    <div className="space-y-8">
      <header className="flex items-center gap-4">
        {organizacionSeleccionada.logoUrl && (
          <img
            src={organizacionSeleccionada.logoUrl}
            alt={organizacionSeleccionada.nombre}
            className="h-16 w-16 rounded-xl object-contain bg-white border border-slate-200 p-1 shadow-sm"
          />
        )}
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-slate-900">{organizacionSeleccionada.nombre}</h1>
          <p className="text-sm text-slate-500">Panel de organización</p>
        </div>
      </header>

      {esAdmin ? <AvisoNueva organizacion={organizacionSeleccionada} /> : null}

      <section>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Información general</h2>
            {!esAdmin ? null : !editMode ? (
              <button 
                onClick={() => setEditMode(true)}
                className="text-sm font-medium text-brand-600 hover:text-brand-700 transition"
              >
                ✏️ Editar
              </button>
            ) : (
              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    setEditMode(false);
                    setForm({
                      nombre: organizacionSeleccionada.nombre || '',
                      descripcion: organizacionSeleccionada.descripcion || '',
                      sitioWeb: organizacionSeleccionada.sitioWeb || '',
                      logoUrl: organizacionSeleccionada.logoUrl || '',
                      videoFondoUrl: organizacionSeleccionada.videoFondoUrl || '',
                      redesSociales: {
                        instagram: organizacionSeleccionada.redesSociales?.instagram || '',
                        facebook: organizacionSeleccionada.redesSociales?.facebook || '',
                        twitter: organizacionSeleccionada.redesSociales?.twitter || '',
                        tiktok: organizacionSeleccionada.redesSociales?.tiktok || '',
                        youtube: organizacionSeleccionada.redesSociales?.youtube || '',
                      },
                    });
                  }}
                  className="text-sm font-medium text-slate-500 hover:text-slate-700 transition"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSave}
                  disabled={saving}
                  className="text-sm font-bold text-brand-600 hover:text-brand-700 transition disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            )}
          </div>

          {!editMode ? (
            <div className="space-y-3 text-sm text-slate-700">
              <p className="flex flex-col">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">ID</span>
                <span className="text-slate-900">{organizacionSeleccionada.id}</span>
              </p>
              <p className="flex flex-col">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Nombre</span>
                <span className="text-slate-900">{organizacionSeleccionada.nombre}</span>
              </p>
              {organizacionSeleccionada.descripcion && (
                <p className="flex flex-col">
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Descripción</span>
                  <span className="text-slate-900">{organizacionSeleccionada.descripcion}</span>
                </p>
              )}
              {organizacionSeleccionada.sitioWeb && (
                <p className="flex flex-col">
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Sitio Web</span>
                  <a 
                    href={organizacionSeleccionada.sitioWeb.startsWith('http') ? organizacionSeleccionada.sitioWeb : `https://${organizacionSeleccionada.sitioWeb}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-brand-600 hover:underline"
                  >
                    {organizacionSeleccionada.sitioWeb}
                  </a>
                </p>
              )}
              {organizacionSeleccionada.redesSociales && Object.values(organizacionSeleccionada.redesSociales).some(Boolean) && (
                <p className="flex flex-col">
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">Redes sociales</span>
                  <span className="flex flex-wrap gap-3">
                    {([
                      ['instagram', 'Instagram'],
                      ['facebook', 'Facebook'],
                      ['twitter', 'X / Twitter'],
                      ['tiktok', 'TikTok'],
                      ['youtube', 'YouTube'],
                    ] as const).map(([key, label]) => {
                      const url = organizacionSeleccionada.redesSociales?.[key];
                      if (!url) return null;
                      return (
                        <a
                          key={key}
                          href={url.startsWith('http') ? url : `https://${url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand-600 hover:underline"
                        >
                          {label}
                        </a>
                      );
                    })}
                  </span>
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="organizacionpage-nombre" className="mb-1 block text-xs font-medium text-slate-500 uppercase">Nombre</label>
                <input id="organizacionpage-nombre" 
                  type="text"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  value={form.nombre}
                  onChange={(e) => setForm({...form, nombre: e.target.value})}
                />
              </div>
              <div>
                <label htmlFor="organizacionpage-descripcion" className="mb-1 block text-xs font-medium text-slate-500 uppercase">Descripción</label>
                <textarea id="organizacionpage-descripcion" 
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  rows={3}
                  value={form.descripcion}
                  onChange={(e) => setForm({...form, descripcion: e.target.value})}
                />
              </div>
              <div>
                <label htmlFor="organizacionpage-sitio-web" className="mb-1 block text-xs font-medium text-slate-500 uppercase">Sitio Web</label>
                <input id="organizacionpage-sitio-web" 
                  type="text"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  placeholder="https://ejemplo.com"
                  value={form.sitioWeb}
                  onChange={(e) => setForm({...form, sitioWeb: e.target.value})}
                />
              </div>
              <div>
                <label htmlFor="organizacionpage-url-del-logo" className="mb-1 block text-xs font-medium text-slate-500 uppercase">URL del Logo</label>
                <input id="organizacionpage-url-del-logo"
                  type="text"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  placeholder="URL de la imagen"
                  value={form.logoUrl}
                  onChange={(e) => setForm({...form, logoUrl: e.target.value})}
                />
                <p className="mt-1 text-xs text-muted">
                  Subí la imagen a{' '}
                  <a href="https://postimages.org/" target="_blank" rel="noopener noreferrer" className="underline">
                    postimages.org
                  </a>{' '}
                  y pegá el link "Direct link". Usá una imagen cuadrada y de buena resolución para que se vea bien en las tarjetas compartibles.
                </p>
              </div>
              <div>
                <label htmlFor="organizacionpage-video-de-fondo-youtube" className="mb-1 block text-xs font-medium text-slate-500 uppercase">Video de fondo (YouTube)</label>
                <input id="organizacionpage-video-de-fondo-youtube"
                  type="text"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  placeholder="https://youtube.com/watch?v=..."
                  value={form.videoFondoUrl}
                  onChange={(e) => setForm({ ...form, videoFondoUrl: e.target.value })}
                />
                {form.videoFondoUrl.trim() !== '' && (
                  videoFondoId ? (
                    <div className="mt-2 flex items-center gap-3">
                      <img
                        src={`https://i.ytimg.com/vi/${videoFondoId}/mqdefault.jpg`}
                        alt="Miniatura del video de fondo"
                        className="h-12 w-20 shrink-0 rounded object-cover"
                      />
                      <p className="text-xs text-emerald-600">
                        Video reconocido. Se va a ver de fondo en el header de tu organización en el portal público.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-amber-600">
                      No pudimos leer el ID de ese link. Pegá la URL completa del video de YouTube.
                    </p>
                  )
                )}
                <p className="mt-1 text-xs text-muted">
                  Se reproduce silenciado, en loop y sin controles. Elegí un video con movimiento parejo:
                  el nombre de la organización va escrito encima.
                </p>
              </div>
              <div>
                <p className="mb-1 block text-xs font-medium text-slate-500 uppercase">Redes sociales</p>
                <div className="grid gap-2">
                  {([
                    ['instagram', 'Instagram', 'https://instagram.com/...'],
                    ['facebook', 'Facebook', 'https://facebook.com/...'],
                    ['twitter', 'X / Twitter', 'https://x.com/...'],
                    ['tiktok', 'TikTok', 'https://tiktok.com/@...'],
                    ['youtube', 'YouTube', 'https://youtube.com/...'],
                  ] as const).map(([key, label, placeholder]) => (
                    <input
                      key={key}
                      type="text"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                      placeholder={`${label}: ${placeholder}`}
                      value={form.redesSociales[key]}
                      onChange={(e) => setForm({...form, redesSociales: {...form.redesSociales, [key]: e.target.value}})}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {esAdmin ? (
        <GestionAfiliaciones tipo="organizacion" entidadId={organizacionSeleccionada.id} entidadNombre={organizacionSeleccionada.nombre} />
      ) : null}

      {esAdmin ? (
        <GestionStaff
          tipo="organizacion"
          entidadId={organizacionSeleccionada.id}
          entidadNombre={organizacionSeleccionada.nombre}
          competencias={competencias}
        />
      ) : null}

      <p className="text-sm text-slate-600">
        ¿Manejás otra?{' '}
        <Link to="/organizacion/nueva" className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 underline">Crear otra organización</Link>
      </p>
    </div>
  );
};

export default OrganizacionPage;
