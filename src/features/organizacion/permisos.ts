import type { PermisosOrganizacion } from '../../types';

/** Lo que responde `/organizaciones/:id/mis-permisos`. */
export type PermisosBackend = {
  esAdmin: boolean;
  canManageEvents: boolean;
  canCreateEvents: boolean;
  canManageVideos: boolean;
  canManageStats: boolean;
  canManageTeams?: boolean;
  competencias: string[];
};

/** Qué puede hacer la persona en una organización. El backend valida igual: esto decide qué se muestra. */
export function resolverPermisos(p: PermisosBackend | null): PermisosOrganizacion {
  const esAdmin = !p || p.esAdmin;
  const todas = esAdmin || !!p?.canManageEvents;
  const videos = esAdmin || !!p?.canManageVideos;
  const stats = esAdmin || !!p?.canManageStats;
  const asignadas = p?.competencias ?? [];
  const gestiona = (competenciaId?: string) => todas || (!!competenciaId && asignadas.includes(competenciaId));
  return {
    esAdmin,
    creaCompetencias: esAdmin || !!p?.canCreateEvents,
    videos,
    stats,
    equipos: esAdmin || !!p?.canManageTeams,
    gestiona,
    ve: (competenciaId) => videos || stats || gestiona(competenciaId),
    soloPartidos: !todas && !videos && !stats && asignadas.length === 0,
  };
}
