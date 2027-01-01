import { authFetch } from '../../../shared/utils/authFetch';
import type { ReglaDeArbitraje } from '../../arbitros/ReglaArbitraje';
import type { Reglas } from '../movimientos/reglas';
import type { ResultadoSorteo } from '../../arbitros/arbitrosService';

export type BackendFase = {
  _id: string;
  temporada: string;
  nombre?: string;
  descripcion?: string;
  tipo?: 'grupo' | 'liga' | 'playoff' | 'promocion' | 'otro';
  estado?: 'programada' | 'en_curso' | 'finalizada';
  orden?: number;
  fechaInicio?: string;
  fechaFin?: string;
  configuracion?: {
    arbitraje?: ReglaDeArbitraje;
    puntuacion?: {
      victoria?: number;
      empate?: number;
      derrota?: number;
      setGanado?: number;
      perderPorW?: number;
      arbitroPresentado?: number;
      penalizacionNoArbitro?: number;
    };
    criteriosDesempate?: string[];
    progresion?: {
      clasificanDirecto?: number;
      mejoresAdicionales?: {
        cantidad?: number;
        posicion?: number;
        criterio?: 'global' | 'por_grupo';
      };
      destinoGanadores?: string | null;
      destinoPerdedores?: string | null;
      estrategiaSembrado?: 'posicion_directa' | 'manual' | 'aleatorio';
    };
    /** Ascensos y descensos. Tiene su propia ruta: ver movimientosService. */
    movimientos?: Reglas | null;
    playoff?: {
      formato?: 'simple' | 'doble_eliminacion';
      idaYVuelta?: boolean;
      tercerPuesto?: boolean;
      rondasConConsolacion?: string[];
    };
  };
};

export async function listFasesByTemporada(temporadaId: string): Promise<BackendFase[]> {
  const params = new URLSearchParams();
  params.set('temporada', temporadaId);
  return authFetch<BackendFase[]>(`/fases?${params.toString()}`);
}

export async function crearFase(payload: {
  temporada: string;
  nombre: string;
  descripcion?: string;
  tipo?: 'grupo' | 'liga' | 'playoff' | 'promocion' | 'otro';
  orden?: number;
  fechaInicio?: string;
  fechaFin?: string;
  numeroClasificados?: number;
  faseOrigenA?: string;
  faseOrigenB?: string;
}) {
  return authFetch<BackendFase>('/fases', { method: 'POST', body: payload });
}

export async function actualizarFase(id: string, body: Partial<BackendFase>) {
  return authFetch<BackendFase>(`/fases/${id}`, { method: 'PUT', body });
}

export async function eliminarFase(id: string) {
  return authFetch<{ mensaje: string }>(`/fases/${id}`, { method: 'DELETE' });
}

export async function generarFixture(faseId: string) {
  return authFetch<{ mensaje: string; cantidad?: number; arbitraje?: ResultadoSorteo | null }>(`/fases/${faseId}/generar-fixture`, { method: 'POST' });
}

/** null: el torneo no lleva promoción. */
export type PromocionArmada = { partidos: number; aviso: string | null };
export type CrucesArmados = {
  fase: string;
  nombre: string;
  partidos: number;
  estado: 'armados' | 'actualizados' | 'estaban' | 'pendiente';
  /** Qué tiene que revisar la organización, si hace falta. */
  aviso: string | null;
};

/** Con partidos sin jugar el backend contesta 409 y dice cuántos: `forzar` la cierra igual. */
export async function finalizarFase(faseId: string, forzar = false) {
  return authFetch<{ mensaje: string; detalles?: { ganadores?: number; campeon?: string | null; cruces?: CrucesArmados[]; promocion?: PromocionArmada | null } }>(
    `/fases/${faseId}/finalizar`, { method: 'POST', body: { forzar } });
}

export async function getFaseById(id: string): Promise<BackendFase> {
  return authFetch<BackendFase>(`/fases/${id}`);
}

export async function recalcularFase(faseId: string) {
  return authFetch<{ mensaje: string }>(`/fases/${faseId}/recalcular`, { method: 'POST' });
}
