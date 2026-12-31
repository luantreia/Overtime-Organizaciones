import React from 'react';
import AvisosSection from '../components/AvisosSection';
import { NotificacionesPanel } from '../../../shared/features/notificaciones/components/NotificacionesPanel';

export default function NotificacionesOrgPage() {
  return (
    <>
    <AvisosSection />
    <NotificacionesPanel
      title="Solicitudes"
      description="Pedidos que esperan tu respuesta"
      entityType="organizacion"
      scope="aprobables"
      canApprove={true}
      showCategoriaFilter={true}
      showEntidadFilter={false}
    />
    </>
  );
}
