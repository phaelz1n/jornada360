import { SYSTEM_CATALOG, canAccessSystem } from '../auth/system-access.js';
import { Icon } from './icons.jsx';

export function SystemHub({ user, permissions, onOpen }) {
  const systems = SYSTEM_CATALOG.filter(system => canAccessSystem(user?.email, system.id, permissions));
  return <section className="system-hub" aria-label="Sistemas liberados"><div className="system-grid">{systems.map(system => <button className={`system-card ${system.tone}`} type="button" key={system.id} onClick={() => onOpen(system.id)}><span className="system-card-icon"><Icon name={system.id === 'ferias' ? 'calendar' : 'home'} size={22} /></span><span><strong>{system.name}</strong><small>{system.description}</small></span><Icon name="arrow" size={18} className="system-card-arrow" /></button>)}</div>{systems.length === 0 && <div className="empty-state"><strong>Nenhum sistema liberado</strong><p>Peça ao administrador para liberar o acesso desta conta.</p></div>}{user?.email?.toLowerCase() === 'operacional4@transpinho.com' && <a className="access-link" href="/administracao/acessos">Gerenciar permissões administrativas →</a>}</section>;
}
