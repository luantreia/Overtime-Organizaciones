import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getOrganizacionesDelUsuario } from '../../features/organizacion/services/organizacionService';
import type { Organizacion } from '../../types';
import { useAuth } from './AuthContext';

type OrganizacionContextValue = {
  organizaciones: Organizacion[];
  organizacionSeleccionada: Organizacion | null;
  loading: boolean;
  /** Falló la carga (no es lo mismo que no tener organizaciones). */
  error: boolean;
  seleccionarOrganizacion: (organizacionId: string) => void;
  recargarOrganizaciones: () => Promise<void>;
};

const OrganizacionContext = createContext<OrganizacionContextValue | undefined>(undefined);

export const ORGANIZACION_STORAGE_KEY = 'overtime_organizacion_actual';

export const OrganizacionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [organizaciones, setOrganizaciones] = useState<Organizacion[]>([]);
  const [organizacionSeleccionada, setOrganizacionSeleccionada] = useState<Organizacion | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState(false);
  // Se cargan por usuario: al montar todavía puede no haber sesión (login, o la de otra app llegando).
  const { user, loading: cargandoSesion } = useAuth();
  const usuarioId = user?.id ?? null;

  // De qué cuenta es lo cargado. Hasta que coincida con la actual se sigue mostrando "cargando", y una
  // respuesta de la cuenta anterior que llega tarde se descarta.
  const [cargadoPara, setCargadoPara] = useState<string | null | undefined>(undefined);
  const cuentaVigente = useRef(usuarioId);
  cuentaVigente.current = usuarioId;

  const cargarOrganizaciones = useCallback(async () => {
    if (!usuarioId) {
      setOrganizaciones([]);
      setOrganizacionSeleccionada(null);
      setError(false);
      setCargadoPara(usuarioId);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(false);
      const organizacionesUsuario = await getOrganizacionesDelUsuario();
      if (cuentaVigente.current !== usuarioId) return;
      setOrganizaciones(organizacionesUsuario);

      const storedOrganizacionId = localStorage.getItem(ORGANIZACION_STORAGE_KEY);
      if (storedOrganizacionId) {
        const matched = organizacionesUsuario.find((o: Organizacion) => o.id === storedOrganizacionId);
        if (matched) {
          setOrganizacionSeleccionada(matched);
          return;
        }
      }

      setOrganizacionSeleccionada(organizacionesUsuario[0] ?? null);
    } catch (error) {
      if (cuentaVigente.current !== usuarioId) return;
      console.error('Error cargando organizaciones', error);
      setError(true);
      setOrganizaciones([]);
      setOrganizacionSeleccionada(null);
    } finally {
      if (cuentaVigente.current === usuarioId) {
        setCargadoPara(usuarioId);
        setLoading(false);
      }
    }
  }, [usuarioId]);

  useEffect(() => {
    void cargarOrganizaciones();
  }, [cargarOrganizaciones]);

  const seleccionarOrganizacion = useCallback(
    (organizacionId: string) => {
      const next = organizaciones.find((o) => o.id === organizacionId) ?? null;
      setOrganizacionSeleccionada(next);
      if (next) {
        localStorage.setItem(ORGANIZACION_STORAGE_KEY, next.id);
      } else {
        localStorage.removeItem(ORGANIZACION_STORAGE_KEY);
      }
    },
    [organizaciones]
  );

  const value = useMemo(
    () => ({
      organizaciones,
      organizacionSeleccionada,
      loading: loading || cargadoPara !== usuarioId || (cargandoSesion && !usuarioId),
      error,
      seleccionarOrganizacion,
      recargarOrganizaciones: cargarOrganizaciones,
    }),
    [organizaciones, organizacionSeleccionada, loading, cargadoPara, cargandoSesion, usuarioId, error, seleccionarOrganizacion, cargarOrganizaciones]
  );

  return <OrganizacionContext.Provider value={value}>{children}</OrganizacionContext.Provider>;
};

export const useOrganizacion = () => {
  const context = useContext(OrganizacionContext);
  if (!context) {
    throw new Error('useOrganizacion debe utilizarse dentro de OrganizacionProvider');
  }
  return context;
};
