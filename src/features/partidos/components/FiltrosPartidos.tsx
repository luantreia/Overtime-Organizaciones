import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { BTN_PRI, BTN_SEC, ETIQUETA, SELECTOR } from '../../jornadas/estilos';

export type Filtro = { nombre: string; todos: string; valor: string; opciones: { id: string; nombre: string }[]; onElegir: (id: string) => void; /** Qué elegir antes. */ falta?: string };

export default function FiltrosPartidos({ filtros, onLimpiar, onCerrar }: { filtros: Filtro[]; onLimpiar: () => void; onCerrar: () => void }) {
  return (
    <ModalBase
      isOpen onClose={onCerrar} title="Filtrar partidos" size="sm" bodyClassName="p-4 sm:p-5"
      footer={(
        <div className="flex gap-2">
          <button type="button" className={`${BTN_SEC} flex-1`} disabled={!filtros.some((f) => f.valor)} onClick={onLimpiar}>Ver todos</button>
          <button type="button" className={`${BTN_PRI} flex-1`} onClick={onCerrar}>Listo</button>
        </div>
      )}
    >
      <div className="space-y-4">
        {filtros.map((f) => (
          <label key={f.nombre} className={ETIQUETA}>
            {f.nombre}
            <select className={`${SELECTOR} mt-1 w-full disabled:bg-slate-100 disabled:text-slate-500`} value={f.valor} disabled={!!f.falta} onChange={(e) => f.onElegir(e.target.value)}>
              <option value="">{f.falta ?? f.todos}</option>
              {f.opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
            </select>
          </label>
        ))}
      </div>
    </ModalBase>
  );
}
