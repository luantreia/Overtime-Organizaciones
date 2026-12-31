import { Link } from 'react-router-dom';
import type { Organizacion } from '../../../types';

/** Qué significa ser nueva y cómo deja de serlo. Si ya está reconocida no ocupa lugar. */
const AvisoNueva = ({ organizacion, enlace = false }: { organizacion: Organizacion; enlace?: boolean }) => {
  if (!organizacion.nueva) return null;
  return (
    <section aria-label="Organización nueva" className={`rounded-2xl border p-4 text-sm ${organizacion.oculta ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-brand-200 bg-brand-50 text-slate-800'}`}>
      <h2 className="text-base font-semibold">
        {organizacion.oculta ? 'Tu organización no aparece en los listados' : 'Tu organización es nueva'}
      </h2>
      <p className="mt-1">
        {organizacion.oculta
          ? 'Varias personas la reportaron. Vuelve sola cuando la acepte una organización reconocida.'
          : 'Ya podés armar ligas: los equipos que elijas reciben una invitación y entran cuando la aceptan.'}
        {' '}Para que pase a reconocida, afiliate a tu asociación o federación.
      </p>
      {enlace ? (
        <Link to="/organizacion?ver=afiliaciones" className="mt-1 inline-flex min-h-[44px] items-center font-semibold text-brand-700 underline">Afiliarme</Link>
      ) : null}
    </section>
  );
};

export default AvisoNueva;
