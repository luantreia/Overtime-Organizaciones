import { Link } from 'react-router-dom';
import { invitacionRecordada } from '../../features/staff/staffService';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { PUBLIC_URL } from '../../utils/publicUrl';

const caja = 'rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center';

/**
 * Lo que se ve cuando no hay organización seleccionada. Antes las 4 pantallas decían
 * "Seleccioná una organización" aunque el usuario no tuviera ninguna para elegir (o la carga
 * hubiera fallado): una cuenta nueva no tenía cómo saber qué hacer.
 */
const SinOrganizacion = () => {
  const { organizaciones, loading, error, recargarOrganizaciones } = useOrganizacion();

  if (loading) {
    return <div className={caja}><p className="text-sm text-slate-500">Cargando tus organizaciones…</p></div>;
  }

  if (error) {
    return (
      <div className={caja} role="alert">
        <h1 className="text-xl font-semibold text-slate-900">No pudimos cargar tus organizaciones</h1>
        <p className="mt-2 text-sm text-slate-500">Puede ser la conexión o que el servidor esté arrancando. Probá de nuevo en unos segundos.</p>
        <button
          type="button"
          onClick={() => void recargarOrganizaciones()}
          className="mt-5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const invitacion = invitacionRecordada();
  if (organizaciones.length === 0 && invitacion) {
    return (
      <div className={caja}>
        <h1 className="text-xl font-semibold text-slate-900">Tenés una invitación al staff</h1>
        <p className="mt-2 text-sm text-slate-500">Falta que la aceptes para entrar a la organización.</p>
        <Link to={`/invitacion/${invitacion}`} className="mt-5 inline-flex rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          Ver la invitación
        </Link>
      </div>
    );
  }

  if (organizaciones.length === 0) {
    return (
      <div className={caja}>
        <h1 className="text-xl font-semibold text-slate-900">Todavía no tenés una organización</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          Para armar torneos necesitás una organización aprobada. Se pide desde tu perfil en Overtime, con este mismo usuario.
          Si ya la pediste, está pendiente de aprobación: cuando la aprobemos va a aparecer acá.
          Si trabajás en una que ya existe, pedile a quien la administra un link de invitación.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <a
            href={`${PUBLIC_URL}/perfil`}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Pedir mi organización
          </a>
          <button
            type="button"
            onClick={() => void recargarOrganizaciones()}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ya me la aprobaron, revisar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={caja}>
      <h1 className="text-xl font-semibold text-slate-900">Seleccioná una organización</h1>
      <p className="mt-2 text-sm text-slate-500">Elegila arriba, en el selector de organización.</p>
    </div>
  );
};

export default SinOrganizacion;
