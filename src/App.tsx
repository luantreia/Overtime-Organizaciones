import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './app/providers/AuthContext';
import { ORGANIZACION_STORAGE_KEY } from './app/providers/OrganizacionContext';
import InvitacionPage from './shared/features/staff/InvitacionPage';
import { PUBLIC_URL } from './shared/utils/publicUrl';
import PerfilPage from './features/perfil/pages/PerfilPage';
import LoginPage from './features/auth/pages/LoginPage';
import OlvidePasswordPage from './features/auth/pages/OlvidePasswordPage';
import ResetPasswordPage from './features/auth/pages/ResetPasswordPage';
import ProtectedRoute from './app/routes/ProtectedRoute';
import OrganizacionPage from './features/organizacion/pages/OrganizacionPage';
import CrearOrganizacionPage from './features/organizacion/pages/CrearOrganizacionPage';
import Navbar from './app/layout/Navbar';
import DashboardOrgPage from './features/dashboard/pages/DashboardOrgPage';
import PartidosPage from './features/partidos/pages/PartidosPage';
import EstadisticasOrgPage from './features/estadisticas/pages/EstadisticasOrgPage';
import NotificacionesOrgPage from './features/notificaciones/pages/NotificacionesOrgPage';
import CompetenciasOrgPage from './features/competencias/pages/CompetenciasOrgPage';
import CompetenciaDetallePage from './features/competencias/pages/CompetenciaDetallePage';
import AltaLigaPage from './features/competencias/pages/AltaLigaPage';
import AltaEdicionPage from './features/competencias/pages/AltaEdicionPage';
import AltaLodPage from './features/competencias/pages/AltaLodPage';
import EdicionRecibidaPage from './features/anfitrionas/pages/EdicionRecibidaPage';
import ActividadesOrgPage from './features/actividades/pages/ActividadesOrgPage';
import JornadasPage from './features/jornadas/JornadasPage';
import JornadaPage from './features/jornadas/JornadaPage';
import ArbitrosPage from './features/arbitros/ArbitrosPage';
import CanalPage from './features/canal/CanalPage';
import EquiposPage from './features/equipos/EquiposPage';
import SedesOrgPage from './features/sedes/pages/SedesOrgPage';

const App = () => {
  const { isAuthenticated, user } = useAuth();
  // El marco de ingreso ocupa todo: sin márgenes y con el alto que deja la barra.
  const enIngreso = /^\/(login|olvide-password|reset-password)/.test(useLocation().pathname);
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 pb-[var(--alto-barra-inferior,0px)]">
      <Navbar />

      <main className={enIngreso ? 'flex flex-1 flex-col [&>.min-h-dvh]:min-h-0 [&>.min-h-dvh]:flex-1' : 'mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8'}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/olvide-password" element={<OlvidePasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          {/* Pública: se abre desde el link que manda el admin, con o sin cuenta. */}
          <Route
            path="/invitacion/:token"
            element={
              <InvitacionPage
                autenticado={isAuthenticated}
                cuenta={user?.email}
                crearCuenta={{ href: `${PUBLIC_URL}/register?app=organizaciones` }}
                onSumado={(organizacionId) => {
                  localStorage.setItem(ORGANIZACION_STORAGE_KEY, organizacionId);
                  window.location.assign('/dashboard');
                }}
              />
            }
          />
          {/* Una sola guarda para todas las rutas privadas: cada página nueva entra como hija acá. */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardOrgPage />} />
            <Route path="/organizacion" element={<OrganizacionPage />} />
            <Route path="/organizacion/nueva" element={<CrearOrganizacionPage />} />
            <Route path="/competencias" element={<CompetenciasOrgPage />} />
            <Route path="/competencias/nueva" element={<AltaLigaPage />} />
            <Route path="/competencias/edicion" element={<AltaEdicionPage />} />
            <Route path="/competencias/lod" element={<AltaLodPage />} />
            <Route path="/competencias/:id" element={<CompetenciaDetallePage />} />
            <Route path="/anfitriona/:id" element={<EdicionRecibidaPage />} />
            <Route path="/partidos" element={<PartidosPage />} />
            <Route path="/actividades" element={<ActividadesOrgPage />} />
            <Route path="/jornadas" element={<JornadasPage />} />
            <Route path="/jornadas/:id" element={<JornadaPage />} />
            <Route path="/arbitros" element={<ArbitrosPage />} />
            <Route path="/equipos" element={<EquiposPage />} />
            <Route path="/sedes" element={<SedesOrgPage />} />
            <Route path="/canal" element={<CanalPage />} />
            <Route path="/estadisticas" element={<EstadisticasOrgPage />} />
            <Route path="/notificaciones" element={<NotificacionesOrgPage />} />
            <Route path="/perfil" element={<PerfilPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>

      <footer className="hidden border-t border-slate-200 bg-white/60 py-4 lg:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} Overtime Dodgeball</span>
          <span>Gestión diaria para Organizadores y Staff</span>
        </div>
      </footer>

    </div>
  );
};

export default App;
