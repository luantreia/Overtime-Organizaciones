import { useState, type FormEvent } from 'react';
import { useToast } from '../../shared/components/Toast/ToastProvider';
import { crearInvitacion } from '../../shared/features/staff/staffService';
import { DT_URL } from '../../shared/utils/dtUrl';
import { BTN_PRI, BTN_SEC, CAMPO, ETIQUETA } from '../jornadas/estilos';
import { guardarDatos, type EquipoGestionado } from './gestionEquiposService';

/** El link para quien va a administrar el equipo. Cuando acepta, la organización deja de administrarlo. */
function BuscarAdmin({ equipo }: { equipo: EquipoGestionado }) {
  const { addToast } = useToast();
  const [link, setLink] = useState('');
  const [creando, setCreando] = useState(false);

  const crear = async () => {
    setCreando(true);
    try {
      const { token } = await crearInvitacion('equipo', equipo._id, { admin: true, roles: [], competencias: [] }, '');
      setLink(`${DT_URL}/invitacion/${token}`);
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: (e as Error)?.message || 'Probá de nuevo.' });
    } finally {
      setCreando(false);
    }
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      addToast({ type: 'success', title: 'Link copiado' });
    } catch {
      addToast({ type: 'error', title: 'No se pudo copiar', message: 'Copialo a mano desde el cuadro.' });
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h2 className="text-sm font-semibold text-slate-900">Pasarle el equipo a su administrador</h2>
      <p className="mt-1 text-sm text-slate-600">
        Mandale un link a quien se vaya a hacer cargo. Cuando lo acepte, tu organización deja de administrarlo; si necesita ayuda, te puede devolver el permiso.
      </p>
      {link ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input readOnly aria-label="Link de invitación" value={link} onFocus={(e) => e.currentTarget.select()} className={`${CAMPO} w-full`} />
          <button type="button" onClick={() => void copiar()} className={BTN_SEC}>Copiar</button>
        </div>
      ) : <button type="button" disabled={creando} onClick={() => void crear()} className={`${BTN_SEC} mt-3`}>{creando ? 'Creando…' : 'Crear link'}</button>}
      {link ? <p className="mt-2 text-xs text-slate-600">Sirve una vez y vence en 7 días.</p> : null}
    </div>
  );
}

export default function DatosEquipo({ equipo, onGuardado }: { equipo: EquipoGestionado; onGuardado: () => void }) {
  const { addToast } = useToast();
  const [v, setV] = useState({ nombre: equipo.nombre, descripcion: equipo.descripcion, escudo: equipo.escudo });
  const [guardando, setGuardando] = useState(false);

  const guardar = async (ev: FormEvent) => {
    ev.preventDefault();
    setGuardando(true);
    try {
      await guardarDatos(equipo._id, { ...v, nombre: v.nombre.trim() });
      addToast({ type: 'success', title: 'Datos guardados' });
      onGuardado();
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo guardar', message: (e as Error)?.message || 'Probá de nuevo.' });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      {equipo.sinAdmin ? <BuscarAdmin equipo={equipo} /> : null}
      <form onSubmit={(e) => void guardar(e)} className="space-y-3">
        <label className={ETIQUETA}>
          Nombre
          <input required value={v.nombre} onChange={(e) => setV({ ...v, nombre: e.target.value })} className={`${CAMPO} mt-1 w-full`} />
        </label>
        <label className={ETIQUETA}>
          Descripción
          <textarea rows={3} value={v.descripcion} onChange={(e) => setV({ ...v, descripcion: e.target.value })} className={`${CAMPO} mt-1 w-full py-2`} />
        </label>
        <label className={ETIQUETA}>
          Link del escudo
          <input type="url" value={v.escudo} onChange={(e) => setV({ ...v, escudo: e.target.value })} placeholder="https://…" className={`${CAMPO} mt-1 w-full`} />
        </label>
        <button type="submit" disabled={guardando} className={BTN_PRI}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </form>
    </div>
  );
}
