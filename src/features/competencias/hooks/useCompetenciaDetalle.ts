import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getCompetenciaDetalle,
  type AdminUser,
  type BackendFase,
  type BackendParticipacionFase,
  type BackendParticipacionTemporada,
  type BackendTemporada,
} from '../services';
import { useAuth } from '../../../app/providers/AuthContext';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';

export type Modalidad = 'Foam' | 'Cloth' | '';
export type Categoria = 'Masculino' | 'Femenino' | 'Mixto' | 'Libre' | '';
export type TipoCompetencia = 'liga' | 'torneo' | 'otro' | '';

/** Los campos editables de la competencia, tal como los muestra el formulario de General. */
export interface DatosCompetencia {
  nombre: string;
  modalidad: Modalidad;
  categoria: Categoria;
  tipo: TipoCompetencia;
  fechaInicio: string;
  fechaFin: string;
  descripcion: string;
  rankedEnabled: boolean;
  /** Texto del input: '' = sin cargar (20 minutos). */
  duracionTiempoMinutos: string;
}

const DATOS_VACIOS: DatosCompetencia = {
  nombre: '',
  modalidad: '',
  categoria: '',
  tipo: '',
  fechaInicio: '',
  fechaFin: '',
  descripcion: '',
  rankedEnabled: false,
  duracionTiempoMinutos: '',
};

/**
 * Lo que comparten las pestañas del detalle de una competencia: los datos de la competencia, su
 * estructura (temporadas → fases → participaciones) y si el usuario puede administrarla.
 *
 * Lo que es de UNA sola pestaña (el formulario de General, los filtros de Partidos, los modales de
 * confirmación de Estructura) no vive acá: vive en esa pestaña. Así la página queda como una
 * cáscara que elige qué pestaña mostrar, y cada pestaña se entiende leyendo un solo archivo.
 *
 * `setFasesPorTemporada` y compañía se exponen porque Estructura refresca una temporada o una fase
 * puntual después de editarla, sin recargar el árbol entero.
 */
export function useCompetenciaDetalle(competenciaId: string | undefined) {
  const { user } = useAuth();
  const [datos, setDatos] = useState<DatosCompetencia>(DATOS_VACIOS);
  const [organizacionId, setOrganizacionId] = useState('');
  const [certamen, setCertamen] = useState<{ _id: string; nombre: string } | null>(null);
  const [tiene, setTiene] = useState<string | null>(null);
  const [esAdminBackend, setEsAdminBackend] = useState<boolean | null>(null);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [temporadas, setTemporadas] = useState<BackendTemporada[]>([]);
  const [fasesPorTemporada, setFasesPorTemporada] = useState<Record<string, BackendFase[]>>({});
  const [participacionesTemporada, setParticipacionesTemporada] = useState<Record<string, BackendParticipacionTemporada[]>>({});
  const [participacionesFase, setParticipacionesFase] = useState<Record<string, BackendParticipacionFase[]>>({});
  const [loading, setLoading] = useState(Boolean(competenciaId));

  const recargar = useCallback(async () => {
    if (!competenciaId) return;
    setLoading(true);
    try {
      const detalle = await getCompetenciaDetalle(competenciaId);

      setDatos({
        nombre: detalle.nombre ?? 'Competencia',
        modalidad: (detalle.modalidad as Modalidad) ?? '',
        categoria: (detalle.categoria as Categoria) ?? '',
        tipo: (detalle.tipo as TipoCompetencia) ?? '',
        fechaInicio: detalle.fechaInicio ? detalle.fechaInicio.slice(0, 10) : '',
        fechaFin: detalle.fechaFin ? detalle.fechaFin.slice(0, 10) : '',
        descripcion: (detalle as any).descripcion ?? '',
        rankedEnabled: Boolean(detalle.rankedEnabled),
        duracionTiempoMinutos: detalle.duracionTiempoMinutos ? String(detalle.duracionTiempoMinutos) : '',
      });
      setCertamen((detalle as any).certamen ?? null);
      setTiene(detalle.tiene ?? null);
      setEsAdminBackend(Boolean(detalle.esAdmin));
      setAdmins((detalle.administradores as AdminUser[]) || []);
      const org = (detalle as any).organizacion;
      setOrganizacionId(typeof org === 'string' ? org : org?._id ?? '');

      const temps = detalle.temporadas ?? [];
      setTemporadas(temps as unknown as BackendTemporada[]);

      const fasesMap: Record<string, BackendFase[]> = {};
      const ptsMap: Record<string, BackendParticipacionTemporada[]> = {};
      const pfMap: Record<string, BackendParticipacionFase[]> = {};
      for (const t of temps) {
        fasesMap[t._id] = t.fases as unknown as BackendFase[];
        ptsMap[t._id] = t.participaciones as unknown as BackendParticipacionTemporada[];
        for (const f of t.fases) {
          pfMap[f._id] = f.participaciones as unknown as BackendParticipacionFase[];
        }
      }
      setFasesPorTemporada(fasesMap);
      setParticipacionesTemporada(ptsMap);
      setParticipacionesFase(pfMap);
    } finally {
      setLoading(false);
    }
  }, [competenciaId]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const { organizaciones } = useOrganizacion();
  const permisos = organizaciones.find((o) => o.id === organizacionId)?.permisos;
  /** Sumar gente a la competencia es sólo de quien administra la organización. */
  const esAdminOrganizacion = permisos ? permisos.esAdmin : user?.rol === 'admin';

  const esAdmin = useMemo(() => {
    if (esAdminBackend || permisos?.gestiona(competenciaId)) return true;
    if (user?.rol === 'admin' || user?.rol === 'manager' || user?.rol === 'editor') return true;
    if (user) {
      const uEmail = (user.email || '').trim().toLowerCase();
      if (admins.some((a) => a._id === user.id)) return true;
      if (uEmail && admins.some((a) => (a.email || '').trim().toLowerCase() === uEmail)) return true;
    }
    return false;
  }, [esAdminBackend, permisos, competenciaId, user, admins]);

  return {
    datos,
    organizacionId,
    certamen,
    /** Qué tiene cargado la competencia, o null si está vacía. */
    tiene,
    /** Lo mismo que hace falta para crear competencias en la organización. */
    puedeAgrupar: permisos ? permisos.creaCompetencias : user?.rol === 'admin',
    esAdmin,
    esAdminOrganizacion,
    puedeVideos: esAdmin || !!permisos?.videos,
    puedeStats: esAdmin || !!permisos?.stats,
    admins,
    setAdmins,
    temporadas,
    setTemporadas,
    fasesPorTemporada,
    setFasesPorTemporada,
    participacionesTemporada,
    setParticipacionesTemporada,
    participacionesFase,
    setParticipacionesFase,
    loading,
    recargar,
  };
}

export type CompetenciaDetalle = ReturnType<typeof useCompetenciaDetalle>;
