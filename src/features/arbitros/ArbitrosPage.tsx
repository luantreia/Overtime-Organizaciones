import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tabs } from 'overtime-kit';
import { useFiltrosURL } from '../../shared/hooks/useFiltrosURL';
import { BTN_PRI, BTN_SEC } from '../jornadas/estilos';
import ModalBase from '../../shared/components/ModalBase/ModalBase';
import SinOrganizacion from '../../shared/components/SinOrganizacion/SinOrganizacion';
import { useToast } from '../../shared/components/Toast/ToastProvider';
import { useOrganizacion } from '../../app/providers/OrganizacionContext';
import { crearInvitacion, nombreDeRol } from '../../shared/features/staff/staffService';
import { formatFechaPartido } from '../../shared/utils/fechaPartido';
import type { Partido } from '../../types';
import CuerpoArbitralModal from '../competencias/modals/CuerpoArbitralModal';
import GestionPlanillerosModal from '../competencias/modals/GestionPlanillerosModal';
import { getArbitros, responderPostulacion, type PaginaArbitros, type PartidoPorCubrir } from './arbitrosService';

const TARJETA = 'rounded-xl border border-slate-200 bg-white px-4';

const titulo = (p: PartidoPorCubrir) => `${p.local ?? 'Por definir'} vs ${p.visitante ?? 'Por definir'}`;
const tienePrincipal = (p: PartidoPorCubrir) => p.personas.some((x) => x.rol === 'arbitro') || p.equipos.some((e) => e.principal);
const estaCubierto = (p: PartidoPorCubrir) => tienePrincipal(p) && p.equipos.every((e) => e.anotados >= e.pide) && p.avisos.length === 0;

/** Lo que el modal de árbitros necesita saber del partido. */
const paraModal = (p: PartidoPorCubrir): Partido => ({
  id: p._id, fecha: p.fecha, rival: '', estado: p.estado, faseId: p.fase ?? undefined,
  equipoLocal: p.local ? { id: '', nombre: p.local } : undefined, equipoVisitante: p.visitante ? { id: '', nombre: p.visitante } : undefined,
} as Partido);
const mismoDia = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString();

const ArbitrosPage = () => {
  const { organizacionSeleccionada } = useOrganizacion();
  const { addToast } = useToast();
  const organizacionId = organizacionSeleccionada?.id;
  const [datos, setDatos] = useState<PaginaArbitros | null>(null);
  const [error, setError] = useState('');
  const url = useFiltrosURL<'ver'>();
  const verPersonas = url.get('ver') === 'personas';
  const [soloFaltan, setSoloFaltan] = useState(true);
  const [eligiendo, setEligiendo] = useState<PartidoPorCubrir | null>(null);
  const [accesos, setAccesos] = useState<PartidoPorCubrir | null>(null);
  const [respondiendo, setRespondiendo] = useState('');
  const [invitando, setInvitando] = useState(false);

  const cargar = useCallback(async () => {
    if (!organizacionId) return;
    try {
      setDatos(await getArbitros(organizacionId));
      setError('');
    } catch (e) {
      setError((e as Error)?.message || 'No pudimos cargar los árbitros.');
    }
  }, [organizacionId]);
  useEffect(() => {
    setDatos(null);
    void cargar();
  }, [cargar]);

  const faltan = useMemo(() => (datos?.partidos ?? []).filter((p) => !estaCubierto(p)), [datos]);

  const responder = async (miembroId: string, nombre: string, acepta: boolean) => {
    if (!organizacionId) return;
    setRespondiendo(miembroId);
    try {
      await responderPostulacion(organizacionId, miembroId, acepta);
      addToast({ type: 'success', title: acepta ? `${nombre} ya es árbitro` : 'Pedido rechazado', message: acepta ? 'Ya aparece al elegir los árbitros de un partido.' : undefined });
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo responder', message: (e as Error)?.message });
    } finally {
      setRespondiendo('');
      void cargar();
    }
  };

  if (!organizacionSeleccionada || !organizacionId) return <SinOrganizacion />;
  const visibles = soloFaltan ? faltan : datos?.partidos ?? [];

  return (
    <div className="-my-3 space-y-3 sm:-my-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">Árbitros</h1>
        {datos?.puedeSumar && <button type="button" className={BTN_PRI} onClick={() => setInvitando(true)}>Invitar</button>}
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error} <button type="button" onClick={() => void cargar()} className="font-semibold underline">Reintentar</button>
        </p>
      )}
      {!datos && !error && <p role="status" className="text-sm text-slate-600">Cargando árbitros…</p>}

      {datos && (
        <>
          {datos.postulaciones.length > 0 && (
            <section className={`${TARJETA} pt-3`} aria-labelledby="titulo-postulaciones">
              <h2 id="titulo-postulaciones" className="text-base font-semibold text-slate-900">Se ofrecieron para arbitrar</h2>
              <ul className="divide-y divide-slate-100">
                {datos.postulaciones.map((p) => (
                  <li key={p.miembroId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <p className="text-sm font-semibold text-slate-900">
                      {p.nombre} <span className="font-normal text-slate-600">· {new Date(p.desde).toLocaleDateString('es-AR')}</span>
                    </p>
                    <div className="flex gap-2">
                      <button type="button" className={BTN_SEC} disabled={respondiendo === p.miembroId} onClick={() => void responder(p.miembroId, p.nombre, false)}>Rechazar</button>
                      <button type="button" className={BTN_PRI} disabled={respondiendo === p.miembroId} onClick={() => void responder(p.miembroId, p.nombre, true)}>Sumar</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Tabs
            aria-label="Qué ver de los árbitros" variante="segmentado" fullWidth value={verPersonas ? 'personas' : 'partidos'} className="[&>button]:min-h-11"
            onChange={(v) => url.set({ ver: v === 'personas' ? v : null })}
            items={[{ id: 'partidos', label: `Por cubrir (${faltan.length})` }, { id: 'personas', label: `Árbitros (${datos.personas.length})` }]}
          />

          {!verPersonas && <section aria-label="Próximos partidos">
            <div>
              {datos.partidos.length > 0 && (
                <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="h-5 w-5 rounded border-slate-300" checked={soloFaltan} onChange={(e) => setSoloFaltan(e.target.checked)} />
                  Sólo los que falta cubrir ({faltan.length})
                </label>
              )}
            </div>
            {visibles.length === 0 ? (
              <p className="py-4 text-sm text-slate-600">{datos.partidos.length ? 'Todos los partidos tienen árbitros.' : 'No hay partidos con fecha por jugar.'}</p>
            ) : (
              <ul className={`${TARJETA} divide-y divide-slate-200`}>
                {visibles.map((p) => (
                  <li key={p._id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0 text-sm">
                      <p className="break-words font-semibold text-slate-900">{titulo(p)}</p>
                      <p className="text-xs text-slate-600">{[formatFechaPartido(p.fecha), p.sede, p.cancha, p.competencia].filter(Boolean).join(' · ')}</p>
                      {p.personas.length > 0 && <p className="text-slate-700">{p.personas.map((x) => `${x.puesto}: ${x.nombre}`).join(' · ')}</p>}
                      {p.equipos.map((e) => (
                        <p key={e.nombre} className={e.anotados < e.pide ? 'font-medium text-amber-800' : 'text-slate-700'}>
                          {e.nombre} pone {e.pide}: {e.anotados < e.pide ? `faltan ${e.pide - e.anotados}` : 'completo'}
                        </p>
                      ))}
                      {!tienePrincipal(p) && <p className="font-medium text-amber-800">Sin árbitro principal</p>}
                      {p.avisos.map((a) => <p key={a} className="font-medium text-rose-700">{a}</p>)}
                    </div>
                    <button type="button" className={`${BTN_SEC} shrink-0`} aria-label={`Elegir árbitros de ${titulo(p)}`} onClick={() => setEligiendo(p)}>Elegir</button>
                  </li>
                ))}
              </ul>
            )}
            {datos.hayMas && <p className="mt-2 text-sm text-slate-600">Se muestran los {datos.partidos.length} más cercanos.</p>}
            {datos.sinFecha > 0 && (
              <p className="mt-2 text-sm text-slate-600">
                Hay {datos.sinFecha} {datos.sinFecha === 1 ? 'partido sin fecha' : 'partidos sin fecha'}. <Link to="/jornadas" className="font-semibold text-brand-700 underline">Armar una jornada</Link>
              </p>
            )}
          </section>}

          {verPersonas && (
            <section aria-label="Tus árbitros y planilleros">
              {datos.personas.length ? (
                <ul className={`${TARJETA} divide-y divide-slate-200`}>
                  {datos.personas.map((p) => (
                    <li key={p.miembroId} className="flex min-h-14 items-center justify-between gap-3 py-2">
                      <p className="min-w-0 break-words text-sm font-semibold text-slate-900">{p.nombre}<span className="block text-xs font-normal text-slate-600">{p.roles.map((r) => nombreDeRol('organizacion', r)).join(', ')}</span></p>
                      <p className="shrink-0 text-right text-sm text-slate-900">{p.proximos} por jugar<span className="block text-xs text-slate-600">dirigió {p.dirigidos}{p.enMesa > 0 && ` · ${p.enMesa} en la mesa`}</span></p>
                    </li>
                  ))}
                </ul>
              ) : <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600">Todavía no hay nadie. Invitá a tus árbitros, o pediles que se ofrezcan desde Overtime Manager, en «Árbitros».</p>}
              {datos.puedeSumar && <Link to="/organizacion?ver=staff" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 hover:underline">Cambiar roles</Link>}
            </section>
          )}
        </>
      )}

      {eligiendo && (
        <CuerpoArbitralModal
          isOpen
          partido={paraModal(eligiendo)}
          partidosDeLaFase={(datos?.partidos ?? []).filter((p) => p.fase === eligiendo.fase && mismoDia(p.fecha, eligiendo.fecha)).map((p) => ({ ...paraModal(p), fecha: eligiendo.fecha }))}
          faseId={eligiendo.fase ?? undefined}
          onClose={() => { setEligiendo(null); void cargar(); }}
          onOtrosAccesos={() => { setAccesos(eligiendo); setEligiendo(null); }}
        />
      )}
      <GestionPlanillerosModal
        isOpen={!!accesos}
        partidoId={accesos?._id}
        faseId={accesos?.fase ?? undefined}
        fechaPartido={accesos?.fecha}
        subtitulo={accesos ? titulo(accesos) : undefined}
        onClose={() => { setAccesos(null); void cargar(); }}
      />
      {invitando && <InvitarArbitro organizacionId={organizacionId} nombre={organizacionSeleccionada.nombre} onClose={() => setInvitando(false)} />}
    </div>
  );
};

/** Un link de un solo uso que suma a la persona como árbitro o planillero. */
const InvitarArbitro = ({ organizacionId, nombre, onClose }: { organizacionId: string; nombre: string; onClose: () => void }) => {
  const { addToast } = useToast();
  const [rol, setRol] = useState('arbitro');
  const [nota, setNota] = useState('');
  const [link, setLink] = useState('');
  const [creando, setCreando] = useState(false);

  const crear = async () => {
    setCreando(true);
    try {
      const { token } = await crearInvitacion('organizacion', organizacionId, { admin: false, roles: [rol], competencias: [] }, nota.trim());
      setLink(`${window.location.origin}/invitacion/${token}`);
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo crear la invitación', message: (e as Error)?.message });
    } finally {
      setCreando(false);
    }
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      addToast({ type: 'success', title: 'Link copiado' });
    } catch {
      addToast({ type: 'info', title: 'No se pudo copiar', message: 'Mantené apretado el link para copiarlo a mano.' });
    }
  };

  return (
    <ModalBase
      isOpen
      onClose={onClose}
      title={link ? 'Mandale este link' : 'Invitar a un árbitro'}
      size="md"
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="flex justify-end gap-2 px-4 pb-1 sm:px-5">
          <button type="button" className={BTN_SEC} onClick={onClose}>{link ? 'Listo' : 'Cancelar'}</button>
          {!link && <button type="button" className={BTN_PRI} disabled={creando} onClick={() => void crear()}>{creando ? 'Creando…' : 'Crear link'}</button>}
        </div>
      }
    >
      {link ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Sirve para una sola persona y vence en 7 días. Si no tiene cuenta, la crea en el momento.</p>
          <p className="select-all break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">{link}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN_PRI} onClick={() => void copiar()}>Copiar link</button>
            <a className={BTN_SEC} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Te sumo a los árbitros de ${nombre} en Overtime. Entrá con este link: ${link}`)}`}>Mandar por WhatsApp</a>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Para
            <select value={rol} onChange={(e) => setRol(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900">
              <option value="arbitro">Arbitrar</option>
              <option value="planillero">Llevar la planilla</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            ¿Para quién es? (opcional)
            <input value={nota} maxLength={80} onChange={(e) => setNota(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900" />
          </label>
        </div>
      )}
    </ModalBase>
  );
};

export default ArbitrosPage;
