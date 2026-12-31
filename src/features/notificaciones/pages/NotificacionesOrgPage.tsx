import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs } from 'overtime-kit';
import { NotificacionesPanel } from '../../../shared/features/notificaciones/components/NotificacionesPanel';
import AvisosSection from '../components/AvisosSection';

/** Lo que pasó y lo que espera respuesta, por separado. */
export default function NotificacionesOrgPage() {
  const [params, setParams] = useSearchParams();
  // La pestaña vive en estado y no en la URL: NotificacionesPanel reescribe todos los parámetros al abrir y borraría `ver`.
  // Por eso mismo, un `estado` en la URL también quiere decir que se estaba en Solicitudes (al recargar).
  const [ver, setVer] = useState(params.get('ver') === 'solicitudes' || params.has('estado') ? 'solicitudes' : 'avisos');
  return (
    <div className="-my-3 space-y-3 sm:-my-4">
      <Tabs
        aria-label="Avisos o solicitudes" variante="segmentado" fullWidth value={ver} className="[&>button]:min-h-11"
        onChange={(v) => { setVer(v); if (v === 'avisos') setParams({}, { replace: true }); }}
        items={[{ id: 'avisos', label: 'Avisos' }, { id: 'solicitudes', label: 'Solicitudes' }]}
      />
      {ver === 'avisos' ? <AvisosSection /> : (
        <NotificacionesPanel title="Solicitudes" description="Pedidos que esperan tu respuesta" entityType="organizacion" scope="aprobables" canApprove showCategoriaFilter showEntidadFilter={false} />
      )}
    </div>
  );
}
