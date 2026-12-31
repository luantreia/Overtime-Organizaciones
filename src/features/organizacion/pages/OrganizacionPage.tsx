import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Tabs } from 'overtime-kit';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useFiltrosURL } from '../../../shared/hooks/useFiltrosURL';
import { BTN_PRI, BTN_SEC } from '../../jornadas/estilos';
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

type Datos = NonNullable<ReturnType<typeof useOrganizacion>['organizacionSeleccionada']>;
const formDe = (o: Datos | null | undefined) => ({
  nombre: o?.nombre || '',
  descripcion: o?.descripcion || '',
  sitioWeb: o?.sitioWeb || '',
  logoUrl: o?.logoUrl || '',
  videoFondoUrl: o?.videoFondoUrl || '',
  redesSociales: {
    instagram: o?.redesSociales?.instagram || '',
    facebook: o?.redesSociales?.facebook || '',
    twitter: o?.redesSociales?.twitter || '',
    tiktok: o?.redesSociales?.tiktok || '',
    youtube: o?.redesSociales?.youtube || '',
  },
});

const OrganizacionPage = () => {
  const { organizacionSeleccionada, recargarOrganizaciones } = useOrganizacion();
  const { addToast } = useToast();
  const organizacionId = organizacionSeleccionada?.id;
  const esAdmin = !!organizacionSeleccionada?.permisos.esAdmin;
  const url = useFiltrosURL<'ver'>();
  const pedida = url.get('ver');
  const ver = esAdmin && (pedida === 'afiliaciones' || pedida === 'staff') ? pedida : 'datos';
  // Para elegir cuáles organiza cada organizador.
  const [competencias, setCompetencias] = useState<Competencia[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [form, setForm] = useState(() => formDe(organizacionSeleccionada));
  useEffect(() => { if (organizacionSeleccionada) setForm(formDe(organizacionSeleccionada)); }, [organizacionSeleccionada]);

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

  const org = organizacionSeleccionada;
  const vacia = !org.descripcion && !org.sitioWeb && !Object.values(org.redesSociales ?? {}).some(Boolean);
  const cancelar = () => { setEditMode(false); setForm(formDe(org)); };
  return (
    <div className="-my-3 space-y-3 sm:-my-4">
      <header className="flex items-center gap-3">
        {org.logoUrl && <img src={org.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1" />}
        <h1 className="line-clamp-2 min-w-0 break-words text-xl font-semibold leading-tight text-slate-900 sm:text-2xl">{org.nombre}</h1>
      </header>
      {esAdmin ? <AvisoNueva organizacion={org} /> : null}
      {esAdmin ? (
        <Tabs
          aria-label="Secciones de la organización" variante="segmentado" fullWidth value={ver} className="[&>button]:min-h-11"
          onChange={(v) => url.set({ ver: v === 'datos' ? null : v })}
          items={[{ id: 'datos', label: 'Datos' }, { id: 'afiliaciones', label: 'Afiliaciones' }, { id: 'staff', label: 'Staff' }]}
        />
      ) : null}

      {ver === 'datos' && (
        <section aria-label="Datos" className="rounded-xl border border-slate-200 bg-white p-4">
          {vacia && <p className="text-sm text-slate-600">{esAdmin ? 'Sumá una descripción, el logo y tus redes: se ven en tu página pública.' : 'Todavía no cargó sus datos.'}</p>}
            <div className="space-y-3 text-sm text-slate-700">
              {organizacionSeleccionada.descripcion && (
                <p className="flex flex-col">
                  <span className="text-xs font-medium text-slate-600">Descripción</span>
                  <span className="text-slate-900">{organizacionSeleccionada.descripcion}</span>
                </p>
              )}
              {organizacionSeleccionada.sitioWeb && (
                <p className="flex flex-col">
                  <span className="text-xs font-medium text-slate-600">Sitio Web</span>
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
                  <span className="text-xs font-medium text-slate-600">Redes sociales</span>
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
          {esAdmin && <button type="button" onClick={() => setEditMode(true)} className={`${BTN_SEC} mt-3`}>Editar datos</button>}
        </section>
      )}
      {ver === 'afiliaciones' && <GestionAfiliaciones tipo="organizacion" entidadId={org.id} entidadNombre={org.nombre} />}
      {ver === 'staff' && <GestionStaff tipo="organizacion" entidadId={org.id} entidadNombre={org.nombre} competencias={competencias} />}
      {ver === 'datos' && <Link to="/organizacion/nueva" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">Crear otra organización</Link>}

      {editMode && (
        <ModalBase
          isOpen onClose={cancelar} title="Datos de la organización" size="md" bodyClassName="p-4 sm:p-5"
          footer={(
            <div className="flex gap-2">
              <button type="button" className={`${BTN_SEC} flex-1`} onClick={cancelar}>Cancelar</button>
              <button type="button" className={`${BTN_PRI} flex-1`} disabled={saving || !form.nombre.trim()} onClick={() => void handleSave()}>{saving ? 'Guardando…' : 'Guardar'}</button>
            </div>
          )}
        >
            <div className="space-y-4">
              <div>
                <label htmlFor="organizacionpage-nombre" className="mb-1 block text-sm font-medium text-slate-700">Nombre</label>
                <input id="organizacionpage-nombre" 
                  type="text"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={form.nombre}
                  onChange={(e) => setForm({...form, nombre: e.target.value})}
                />
              </div>
              <div>
                <label htmlFor="organizacionpage-descripcion" className="mb-1 block text-sm font-medium text-slate-700">Descripción</label>
                <textarea id="organizacionpage-descripcion" 
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  rows={3}
                  value={form.descripcion}
                  onChange={(e) => setForm({...form, descripcion: e.target.value})}
                />
              </div>
              <div>
                <label htmlFor="organizacionpage-sitio-web" className="mb-1 block text-sm font-medium text-slate-700">Sitio Web</label>
                <input id="organizacionpage-sitio-web" 
                  type="text"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="https://ejemplo.com"
                  value={form.sitioWeb}
                  onChange={(e) => setForm({...form, sitioWeb: e.target.value})}
                />
              </div>
              <div>
                <label htmlFor="organizacionpage-url-del-logo" className="mb-1 block text-sm font-medium text-slate-700">URL del Logo</label>
                <input id="organizacionpage-url-del-logo"
                  type="text"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="URL de la imagen"
                  value={form.logoUrl}
                  onChange={(e) => setForm({...form, logoUrl: e.target.value})}
                />
                <p className="mt-1 text-xs text-slate-600">
                  Subí la imagen a{' '}
                  <a href="https://postimages.org/" target="_blank" rel="noopener noreferrer" className="underline">
                    postimages.org
                  </a>{' '}
                  y pegá el link "Direct link". Usá una imagen cuadrada y de buena resolución para que se vea bien en las tarjetas compartibles.
                </p>
              </div>
              <div>
                <label htmlFor="organizacionpage-video-de-fondo-youtube" className="mb-1 block text-sm font-medium text-slate-700">Video de fondo (YouTube)</label>
                <input id="organizacionpage-video-de-fondo-youtube"
                  type="text"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
                <p className="mt-1 text-xs text-slate-600">
                  Se reproduce silenciado, en loop y sin controles. Elegí un video con movimiento parejo:
                  el nombre de la organización va escrito encima.
                </p>
              </div>
              <div>
                <p className="mb-1 block text-sm font-medium text-slate-700">Redes sociales</p>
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
                      aria-label={label}
                      className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder={`${label}: ${placeholder}`}
                      value={form.redesSociales[key]}
                      onChange={(e) => setForm({...form, redesSociales: {...form.redesSociales, [key]: e.target.value}})}
                    />
                  ))}
                </div>
              </div>
            </div>
        </ModalBase>
      )}
    </div>
  );
};

export default OrganizacionPage;
