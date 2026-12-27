import { useCallback, useEffect, useState } from 'react';
import { TrashIcon, UserPlusIcon } from '@heroicons/react/20/solid';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { listarAdmins, listarMiembros, nombreDeRol } from '../../../shared/features/staff/staffService';
import {
  listAsignacionesPorPartido,
  listAsignacionesPorFase,
  crearAsignacion,
  revocarAsignacion,
  finDelDia,
  nombreDeUsuario,
  emailDeUsuario,
  ROLES_PLANILLERO,
  type BackendAsignacionPartido,
  type RolPlanillero,
} from '../services/asignacionesPartidoService';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  /** Alcance: si viene `partidoId` es una asignación puntual; si no, es el cuerpo estable de la fase. */
  partidoId?: string;
  faseId?: string;
  /** Fecha del partido — se usa para vencer la asignación al final de ese día. */
  fechaPartido?: string;
  titulo?: string;
  subtitulo?: string;
};

type Opcion = { id: string; texto: string; roles: string[] };
/** Opción del selector para sumar por email a alguien que no está en el staff (sólo admin). */
const POR_EMAIL = 'email';

const inputClass =
  'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500';

function Fila({
  a,
  heredada,
  onRevocar,
}: {
  a: BackendAsignacionPartido;
  heredada?: boolean;
  onRevocar?: (id: string) => void;
}) {
  const email = emailDeUsuario(a);
  const rol = ROLES_PLANILLERO.find((r) => r.value === a.rol);
  return (
    <li className="flex min-h-[44px] flex-wrap items-center gap-x-3 gap-y-1 py-2.5 sm:flex-nowrap">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{nombreDeUsuario(a)}</p>
        {email && <p className="truncate text-xs text-muted">{email}</p>}
      </div>
      <span className="flex-shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
        {rol?.label || a.rol}
      </span>
      {a.hasta && (
        <span className="flex-shrink-0 text-[11px] text-muted">
          hasta {new Date(a.hasta).toLocaleDateString()}
        </span>
      )}
      {heredada ? (
        <span className="flex-shrink-0 rounded-full border border-slate-200 px-2 py-0.5 text-2xs font-bold uppercase tracking-wide text-muted">
          de la fase
        </span>
      ) : (
        onRevocar && (
          <button
            type="button"
            title="Revocar acceso"
            onClick={() => onRevocar(a._id)}
            className="flex-shrink-0 rounded-lg p-1.5 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        )
      )}
    </li>
  );
}

export default function GestionPlanillerosModal({
  isOpen,
  onClose,
  partidoId,
  faseId,
  fechaPartido,
  titulo,
  subtitulo,
}: Props) {
  const [propias, setPropias] = useState<BackendAsignacionPartido[]>([]);
  const [heredadas, setHeredadas] = useState<BackendAsignacionPartido[]>([]);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [email, setEmail] = useState('');
  const [staff, setStaff] = useState<Opcion[]>([]);
  const [persona, setPersona] = useState('');
  const { organizacionSeleccionada } = useOrganizacion();
  const organizacionId = organizacionSeleccionada?.id;
  const esAdmin = !!organizacionSeleccionada?.permisos.esAdmin;
  const [rol, setRol] = useState<RolPlanillero>('planillero');
  const { addToast } = useToast();

  const esDePartido = !!partidoId;

  const cargar = useCallback(async () => {
    if (!isOpen) return;
    setCargando(true);
    try {
      if (esDePartido && partidoId) {
        const [delPartido, deLaFase] = await Promise.all([
          listAsignacionesPorPartido(partidoId),
          faseId ? listAsignacionesPorFase(faseId) : Promise.resolve([] as BackendAsignacionPartido[]),
        ]);
        setPropias(delPartido.filter((a) => a.estado === 'activa'));
        setHeredadas(deLaFase.filter((a) => a.estado === 'activa'));
      } else if (faseId) {
        const deLaFase = await listAsignacionesPorFase(faseId);
        setPropias(deLaFase.filter((a) => a.estado === 'activa'));
        setHeredadas([]);
      }
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'No pudimos cargar quién está asignado' });
    } finally {
      setCargando(false);
    }
  }, [isOpen, esDePartido, partidoId, faseId, addToast]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    if (!isOpen || !organizacionId) return;
    let vigente = true;
    void Promise.all([
      listarMiembros('organizacion', organizacionId).catch(() => []),
      listarAdmins('organizacion', organizacionId).catch(() => []),
    ]).then(([miembros, admins]) => {
      if (!vigente) return;
      const opciones = new Map<string, Opcion>();
      admins.forEach((a) => opciones.set(a.id, { id: a.id, texto: `${a.nombre || a.email || a.id} · Admin`, roles: [] }));
      miembros.forEach((m) =>
        opciones.set(m.id, {
          id: m.id,
          texto: `${m.nombre || m.email || m.id} · ${m.roles.map((r) => nombreDeRol('organizacion', r)).join(', ')}`,
          roles: m.roles,
        }),
      );
      setStaff([...opciones.values()].sort((a, b) => a.texto.localeCompare(b.texto)));
    });
    return () => {
      vigente = false;
    };
  }, [isOpen, organizacionId]);

  const elegirPersona = (id: string) => {
    setPersona(id);
    // Si está cargado como planillero o árbitro, lo más probable es que venga a eso.
    const suyo = ROLES_PLANILLERO.find((r) => staff.find((s) => s.id === id)?.roles.includes(r.value));
    if (suyo) setRol(suyo.value);
  };

  useEffect(() => {
    if (!isOpen) {
      setEmail('');
      setPersona('');
      setRol('planillero');
    }
  }, [isOpen]);

  const handleAgregar = async () => {
    const porEmail = persona === POR_EMAIL;
    if (porEmail ? !email.trim() : !persona) return;
    setGuardando(true);
    try {
      await crearAsignacion({
        ...(porEmail ? { email: email.trim() } : { usuarioId: persona }),
        ...(esDePartido ? { partido: partidoId } : { fase: faseId }),
        rol,
        // Una asignación de partido vence al terminar ese día: los colaboradores suelen usar un
        // teléfono prestado y el acceso no debería sobrevivir a la devolución del aparato.
        hasta: esDePartido ? finDelDia(fechaPartido) : undefined,
      });
      addToast({ type: 'success', title: 'Listo', message: 'Acceso otorgado' });
      setEmail('');
      setPersona('');
      await cargar();
    } catch (error: any) {
      addToast({ type: 'error', title: 'No se pudo asignar', message: error?.message || 'Probá de nuevo.' });
    } finally {
      setGuardando(false);
    }
  };

  const handleRevocar = async (id: string) => {
    try {
      await revocarAsignacion(id);
      addToast({ type: 'success', title: 'Acceso revocado' });
      await cargar();
    } catch (error: any) {
      addToast({ type: 'error', title: 'Error', message: error?.message || 'No pudimos revocar' });
    }
  };

  if (!isOpen) return null;

  const ayudaRol = ROLES_PLANILLERO.find((r) => r.value === rol)?.ayuda;

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title={titulo || (esDePartido ? 'Quién trabaja en el partido' : 'Quién trabaja en la fase')}
      subtitle={subtitulo}
      size="md"
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="flex justify-end px-4 pb-1 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200"
          >
            Cerrar
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Heredados de la fase: se muestran para que se entienda por qué alguien puede cargar
            este partido sin figurar asignado acá. */}
        {heredadas.length > 0 && (
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">
              Del cuerpo de la fase
            </h4>
            <ul className="mt-1 divide-y divide-slate-100 border-t border-slate-100">
              {heredadas.map((a) => (
                <Fila key={a._id} a={a} heredada />
              ))}
            </ul>
            <p className="mt-1.5 text-[11px] text-muted">
              Ya pueden cargar este partido. Se gestionan desde la fase.
            </p>
          </div>
        )}

        <div>
          <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">
            {esDePartido ? 'Asignados a este partido' : 'Cuerpo estable de la fase'}
          </h4>
          {cargando ? (
            <div className="mt-2 space-y-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-11 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : propias.length === 0 ? (
            <div className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-6 text-center">
              <p className="text-sm text-muted">
                {esDePartido ? 'Nadie asignado a este partido' : 'Todavía no hay nadie en esta fase'}
              </p>
            </div>
          ) : (
            <ul className="mt-1 divide-y divide-slate-100 border-t border-slate-100">
              {propias.map((a) => (
                <Fila key={a._id} a={a} onRevocar={handleRevocar} />
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 sm:p-4">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-slate-500">
            <UserPlusIcon className="h-4 w-4" />
            Dar acceso
          </h4>
          <div className="mt-3 space-y-2">
            <select aria-label="Persona" value={persona} onChange={(e) => elegirPersona(e.target.value)} className={inputClass}>
              <option value="">{staff.length ? 'Elegí a alguien del staff…' : 'Todavía no hay staff cargado'}</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.texto}</option>
              ))}
              {esAdmin && <option value={POR_EMAIL}>Otra persona, por email…</option>}
            </select>
            {persona === POR_EMAIL && <input
              type="email"
              inputMode="email"
              aria-label="Email"
              placeholder="email@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />}
            <div className="grid gap-2 sm:grid-cols-2">
              <select aria-label="Rol" value={rol} onChange={(e) => setRol(e.target.value as RolPlanillero)} className={inputClass}>
                {ROLES_PLANILLERO.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleAgregar()}
                disabled={guardando || (persona === POR_EMAIL ? !email.trim() : !persona)}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
              >
                {guardando ? 'Dando acceso…' : 'Dar acceso'}
              </button>
            </div>
            {ayudaRol && <p className="text-[11px] text-slate-500">{ayudaRol}</p>}
            <p className="text-[11px] text-muted">
              {esDePartido
                ? 'El acceso vence al final del día del partido.'
                : 'Habilita a la persona en todos los partidos de esta fase.'}{' '}
              Nunca permite editar un partido ya finalizado.
              {!esAdmin && ' Si falta alguien, pedile a quien administra la organización que lo sume al staff.'}
            </p>
          </div>
        </div>
      </div>
    </ModalBase>
  );
}
