import { useNavigate } from 'react-router-dom';
import {
  BellIcon,
  BuildingOffice2Icon,
  CalendarDaysIcon,
  ChartBarIcon,
  ClockIcon,
  FlagIcon,
  HomeIcon,
  MapPinIcon,
  TicketIcon,
  TrophyIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import BarraNavegacion from '../../shared/components/BarraNavegacion';
import { useAuth } from '../providers/AuthContext';
import { useOrganizacion } from '../providers/OrganizacionContext';
import { useAvisosSinLeer } from '../../features/notificaciones/hooks/useAvisosSinLeer';
import OrganizationSelector from '../../features/organizacion/components/OrganizationSelector';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  // Sólo lo que le toca a cada rol. Quien planilla o arbitra trabaja en Overtime Partido.
  const permisos = useOrganizacion().organizacionSeleccionada?.permisos;
  const conCompetencias = !permisos?.soloPartidos;
  const sinLeer = useAvisosSinLeer(isAuthenticated && conCompetencias);

  return (
    <BarraNavegacion
      marca="ORG"
      nombre="Overtime Organizaciones"
      bajada="Panel de competencias"
      inicio="/dashboard"
      contexto={isAuthenticated ? <OrganizationSelector /> : null}
      principales={[
        { to: '/dashboard', label: 'Inicio', Icon: HomeIcon },
        ...(conCompetencias
          ? [
              { to: '/competencias', label: 'Competencias', Icon: TrophyIcon },
              { to: '/partidos', label: 'Partidos', Icon: CalendarDaysIcon },
              { to: '/notificaciones', label: 'Notificaciones', Icon: BellIcon, aviso: true, pendientes: sinLeer },
            ]
          : []),
      ]}
      secundarias={[
        {
          links: [
            { to: '/organizacion', label: 'Organización', Icon: BuildingOffice2Icon },
            ...(conCompetencias ? [{ to: '/jornadas', label: 'Jornadas', Icon: ClockIcon }] : []),
            ...(conCompetencias ? [{ to: '/arbitros', label: 'Árbitros', Icon: FlagIcon }] : []),
            ...(!permisos || permisos.creaCompetencias ? [{ to: '/actividades', label: 'Actividades', Icon: TicketIcon }] : []),
            ...(!permisos || permisos.esAdmin ? [{ to: '/sedes', label: 'Sedes', Icon: MapPinIcon }] : []),
            ...(conCompetencias ? [{ to: '/estadisticas', label: 'Estadísticas', Icon: ChartBarIcon }] : []),
            { to: '/perfil', label: 'Perfil', Icon: UserCircleIcon },
          ],
        },
      ]}
      autenticado={isAuthenticated}
      cuenta={user?.nombre || user?.email}
      onSalir={() => {
        logout();
        navigate('/login');
      }}
    />
  );
}
