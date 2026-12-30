import { useEffect, useState } from 'react';
import { alCambiarAvisos, listarAvisos } from '../services/avisosService';

/** Cuántos avisos hay sin leer. Se actualiza al leerlos, al volver a la pestaña y cada dos minutos. */
export function useAvisosSinLeer(activo: boolean) {
  const [cantidad, setCantidad] = useState(0);
  useEffect(() => {
    if (!activo) {
      setCantidad(0);
      return undefined;
    }
    let vigente = true;
    const cargar = () => {
      if (document.visibilityState === 'hidden') return;
      listarAvisos(1).then((r) => { if (vigente) setCantidad(r?.noLeidas ?? 0); }).catch(() => {});
    };
    cargar();
    const reloj = window.setInterval(cargar, 120000);
    document.addEventListener('visibilitychange', cargar);
    const soltar = alCambiarAvisos(cargar);
    return () => {
      vigente = false;
      window.clearInterval(reloj);
      document.removeEventListener('visibilitychange', cargar);
      soltar();
    };
  }, [activo]);
  return cantidad;
}
