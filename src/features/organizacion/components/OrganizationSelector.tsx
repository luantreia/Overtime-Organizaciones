import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import SelectorBarra, { SelectorBarraCargando } from '../../../shared/components/SelectorBarra';

const OrganizationSelector = () => {
  const { organizaciones, organizacionSeleccionada, seleccionarOrganizacion, loading } = useOrganizacion();

  if (loading) return <SelectorBarraCargando etiqueta="Cargando organizaciones" />;

  if (!organizaciones.length) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white/60 px-4 py-2 text-sm text-slate-500">
        Sin organizaciones disponibles
      </div>
    );
  }

  return (
    <SelectorBarra
      etiqueta="Organización"
      valor={organizacionSeleccionada?.id ?? ''}
      texto={organizacionSeleccionada?.nombre ?? 'Seleccionar organización'}
      opciones={organizaciones.map((o) => ({ valor: o.id, texto: o.nombre }))}
      onCambiar={seleccionarOrganizacion}
    />
  );
};

export default OrganizationSelector;
