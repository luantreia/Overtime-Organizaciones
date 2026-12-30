import { useEffect, useState } from 'react';
import { listarAdmins, listarMiembros, nombreDeRol } from '../../../shared/features/staff/staffService';

export type PersonaStaff = { id: string; nombre: string; /** Qué es en la organización. */ detalle: string; roles: string[] };

/** Administradores y staff de la organización, ordenados por nombre. Sin organización no pide nada. */
export function useStaffAsignable(organizacionId?: string) {
  const [staff, setStaff] = useState<PersonaStaff[]>([]);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (!organizacionId) return;
    let vigente = true;
    setCargando(true);
    void Promise.all([
      listarMiembros('organizacion', organizacionId).catch(() => []),
      listarAdmins('organizacion', organizacionId).catch(() => []),
    ]).then(([miembros, admins]) => {
      if (!vigente) return;
      const personas = new Map<string, PersonaStaff>();
      admins.forEach((a) => personas.set(a.id, { id: a.id, nombre: a.nombre || a.email || a.id, detalle: 'Admin', roles: [] }));
      miembros.forEach((m) => personas.set(m.id, {
        id: m.id,
        nombre: m.nombre || m.email || m.id,
        detalle: m.roles.map((r) => nombreDeRol('organizacion', r)).join(', '),
        roles: m.roles,
      }));
      setStaff([...personas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setCargando(false);
    });
    return () => { vigente = false; };
  }, [organizacionId]);

  return { staff, cargando };
}
