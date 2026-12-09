import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useHEEngineData } from '../../engine/useHEEngineData';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import { Modal } from '../ui/Modal';
import { itensBarraInferior, itensDoMais } from './navigation';

/* Navegação do celular: até 4 destinos fixos + "Mais", que abre o restante do menu agrupado
 * como na barra lateral. Só é montada em telas estreitas (ver AppLayout). */
export function BottomNav() {
  const { dias } = useHEEngineData();
  const { papel } = useWorkspace();
  const [maisAberto, setMaisAberto] = useState(false);
  const pendenciasAbertas = dias.reduce((s, d) => s + d.pendentes, 0);
  const fixos = itensBarraInferior(papel);
  const grupos = itensDoMais(papel);

  return (
    <>
      <nav className="bottomnav" aria-label="Navegação principal">
        {fixos.map(({ to, label, curto, icon: Icon, end, countKey }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `bottomnav-link${isActive ? ' active' : ''}`} aria-label={label}>
            <span className="bottomnav-icone">
              <Icon size={20} aria-hidden />
              {countKey === 'pendencias' && pendenciasAbertas > 0 && (
                <span className="badge-count">{pendenciasAbertas}</span>
              )}
            </span>
            <span className="bottomnav-rotulo">{curto ?? label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className="bottomnav-link"
          aria-haspopup="dialog"
          aria-expanded={maisAberto}
          onClick={() => setMaisAberto(true)}
        >
          <span className="bottomnav-icone">
            <Menu size={20} aria-hidden />
          </span>
          <span className="bottomnav-rotulo">Mais</span>
        </button>
      </nav>

      {maisAberto && (
        <Modal title="Mais telas" onClose={() => setMaisAberto(false)} className="modal--sheet">
          <nav aria-label="Demais telas" className="sheet-nav">
            {grupos.map((grupo) => (
              <div key={grupo.id} role="group" aria-label={grupo.titulo}>
                <div className="sidebar-grupo-titulo">{grupo.titulo}</div>
                {grupo.itens.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) => `sheet-link${isActive ? ' active' : ''}`}
                    onClick={() => setMaisAberto(false)}
                  >
                    <Icon size={18} aria-hidden />
                    {label}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </Modal>
      )}
    </>
  );
}
