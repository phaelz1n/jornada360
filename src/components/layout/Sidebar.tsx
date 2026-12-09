import { NavLink } from 'react-router-dom';
import { useHEEngineData } from '../../engine/useHEEngineData';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import { gruposParaPapel } from './navigation';

const DIAS_SEMANA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];

/* Data real do sistema — nunca fixa. Recalculada a cada render (o rodapé não precisa de estado
 * próprio: se a aba ficar aberta passando da meia-noite, o próximo render já mostra o dia certo). */
function dataRodape(): string {
  const hoje = new Date();
  const dd = String(hoje.getDate()).padStart(2, '0');
  const mm = String(hoje.getMonth() + 1).padStart(2, '0');
  const yyyy = hoje.getFullYear();
  return `${dd}/${mm}/${yyyy} · ${DIAS_SEMANA[hoje.getDay()]}`;
}

export function Sidebar() {
  const { dias } = useHEEngineData();
  const { workspace, papel } = useWorkspace();
  const pendenciasAbertas = dias.reduce((s, d) => s + d.pendentes, 0);
  const grupos = gruposParaPapel(papel);

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-brand-mark" aria-hidden="true">J</div>
        <div className="sidebar-brand-text">
          <div className="name">JORNADA360</div>
          <div className="sub">Central Inteligente de Gestão e Auditoria de Jornada</div>
        </div>
      </div>
      <div className="sidebar-scope">{(workspace.company.nome || 'Empresa não configurada').toUpperCase()}</div>
      <nav className="sidebar-nav" aria-label="Navegação principal">
        {grupos.map((grupo) => (
          <div key={grupo.id} className="sidebar-grupo" role="group" aria-labelledby={`nav-grupo-${grupo.id}`}>
            <div className="sidebar-grupo-titulo" id={`nav-grupo-${grupo.id}`}>
              {grupo.titulo}
            </div>
            {grupo.itens.map(({ to, label, icon: Icon, end, countKey }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
              >
                <Icon size={17} strokeWidth={2} aria-hidden />
                {label}
                {countKey === 'pendencias' && pendenciasAbertas > 0 && (
                  <span className="badge-count">{pendenciasAbertas}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-foot">
        <NavLink to="/portfolio" className="sidebar-foot-link">
          Portfólio
        </NavLink>
        <span>{dataRodape()}</span>
      </div>
    </aside>
  );
}
