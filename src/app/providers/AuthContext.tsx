import type { ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { login as loginRequest, getProfile } from '../../features/auth/services/authService';
import type { Usuario } from '../../types';
import { identificarUsuario } from '../../shared/observabilidad/sentry';
import {
  alVolverALaApp,
  cerrarSesionCompartida,
  compartirSesion,
  reiniciarSiCambioLaCuenta,
  sincronizarSesion,
} from '../../shared/utils/sesionCompartida';

type AuthContextValue = {
  user: Usuario | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_STORAGE_KEY = 'overtime_token';
const REFRESH_TOKEN_STORAGE_KEY = 'overtime_refresh_token';

const getStoredToken = () => localStorage.getItem(TOKEN_STORAGE_KEY);

const setStoredToken = (token: string | null) => {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    return;
  }
  localStorage.removeItem(TOKEN_STORAGE_KEY);
};

const setStoredRefreshToken = (token: string | null) => {
  if (token) {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
    return;
  }
  localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
};

type AuthProviderProps = {
  children: ReactNode;
};

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  // Al abrir se espera a saber de quién es la sesión: pudo cambiar la cuenta en otra app, y mostrar
  // la guardada acá dejaría ver los datos de la persona anterior.
  const [buscandoSesion, setBuscandoSesion] = useState<boolean>(true);
  const usuarioActual = useRef<string | null>(null);
  usuarioActual.current = user?.id ?? null;

  const handleProfileLoad = useCallback(async () => {
    try {
      setLoading(true);
      const profile = await getProfile();
      setUser(profile);
      setError(null);
    } catch (err) {
      console.error(err);
      setUser(null);
      setStoredToken(null);
      setStoredRefreshToken(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (buscandoSesion) return;
    if (token) {
      void handleProfileLoad();
    } else {
      setLoading(false);
    }
  }, [handleProfileLoad, token, buscandoSesion]);

  /** Toma la sesión abierta (o cerrada) desde otra app de Overtime. */
  useEffect(() => {
    const sincronizar = async () => {
      const resultado = await sincronizarSesion<Usuario>();
      if (reiniciarSiCambioLaCuenta(usuarioActual.current)) return;
      // Misma cuenta: sólo se renovaron los tokens guardados. Tocar el estado recargaría la pantalla
      // y se perdería lo que se esté cargando.
      if (resultado.tipo === 'abierta' && resultado.sesion.user.id !== usuarioActual.current) {
        const { sesion } = resultado;
        setToken(sesion.accessToken);
        setUser(sesion.user);
        setError(null);
      }
      if (resultado.tipo === 'cerrada') {
        setUser(null);
        setToken(null);
      }
    };
    void sincronizar().finally(() => setBuscandoSesion(false));
    return alVolverALaApp(() => void sincronizar());
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      setLoading(true);
      const { accessToken, refreshToken: rt, user } = await loginRequest({ email, password });
      setStoredToken(accessToken);
      setStoredRefreshToken(rt);
      compartirSesion(rt);
      setToken(accessToken);
      setUser(user);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Credenciales inválidas o servicio no disponible');
      setUser(null);
      setStoredToken(null);
      setStoredRefreshToken(null);
      setToken(null);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setStoredRefreshToken(null);
    cerrarSesionCompartida();
    setUser(null);
    setToken(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    await handleProfileLoad();
  }, [handleProfileLoad]);


  /**
   * Un efecto que sigue al estado, en vez de avisarle a Sentry en cada lugar donde `user`
   * cambia. Una sola fuente no se puede desincronizar: si mañana aparece otra transición,
   * esta queda cubierta.
   */
  useEffect(() => {
    identificarUsuario(user ? { id: user.id, rol: (user as { rol?: string }).rol } : null);
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      loading: loading || buscandoSesion,
      error,
      isAuthenticated: Boolean(user),
      token: buscandoSesion ? null : token,
      login,
      logout,
      refreshProfile,
    }),
    [user, loading, buscandoSesion, error, token, login, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
};

export const useToken = () => {
  const { token } = useAuth();
  return token;
};
