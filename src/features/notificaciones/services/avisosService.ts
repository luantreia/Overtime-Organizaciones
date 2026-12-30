import { authFetch } from '../../../shared/utils/authFetch';

export type Aviso = { _id: string; titulo: string; mensaje: string; link: string; leida: boolean; createdAt: string };

/** Sólo los que se atienden en esta app: quien también es DT o juega ve los otros en las suyas. */
export const listarAvisos = (limit: number) =>
  authFetch<{ items: Aviso[]; noLeidas: number }>(`/notificaciones?app=organizaciones&limit=${limit}`);

const CAMBIO = 'avisos:cambio';
/** El número de la campana se entera de lo que se leyó en la página. */
const avisarCambio = () => window.dispatchEvent(new Event(CAMBIO));
export const alCambiarAvisos = (fn: () => void) => {
  window.addEventListener(CAMBIO, fn);
  return () => window.removeEventListener(CAMBIO, fn);
};

export const marcarAvisoLeido = (id: string) => authFetch(`/notificaciones/${id}/leida`, { method: 'PATCH' }).then(avisarCambio);
export const marcarTodosLeidos = () => authFetch('/notificaciones/leidas?app=organizaciones', { method: 'PATCH' }).then(avisarCambio);
