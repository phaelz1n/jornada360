import { useLocation, useNavigate } from 'react-router-dom';
import { DoorOpen, LogOut, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import { useAuth } from '../../auth/AuthContext';
import { useMediaQuery, MEDIA_CELULAR } from '../../hooks/useMediaQuery';
import { tituloDaRota } from './navigation';
import { ContaMobile } from './ContaMobile';
import { SeletorTema } from './SeletorTema';

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { workspace, empresas, setWorkspaceAtivo, sairDoWorkspace, carregando, recarregar, modo, papel } = useWorkspace();
  const { usuario, sair } = useAuth();

  const title = tituloDaRota(location.pathname);
  const celular = useMediaQuery(MEDIA_CELULAR);
  const isDemo = workspace.environment === 'demo';

  /* Sair da conta é diferente de sair da empresa, e a interface precisa deixar isso claro: um
   * encerra a sessão no servidor, o outro só desfaz a escolha de onde estou trabalhando. */
  async function encerrarSessao() {
    sairDoWorkspace();
    await sair();
    navigate('/bem-vindo');
  }

  const controles = (
    <>
        {/* Recarga manual existe porque, com servidor, os dados podem ter mudado por outra pessoa
            enquanto esta tela estava aberta. */}
        {modo === 'remoto' && (
          <button
            className="btn btn-sm"
            onClick={() => void recarregar()}
            disabled={carregando}
            title="Buscar as alterações mais recentes do servidor"
            aria-label="Buscar as alterações mais recentes do servidor"
          >
            <RefreshCw size={13} className={carregando ? 'girando' : undefined} aria-hidden />
            <span className="rotulo-conta">Atualizar dados</span>
          </button>
        )}

        <select
          className="select"
          value={workspace.id}
          onChange={(e) => setWorkspaceAtivo(e.target.value)}
          title="Trocar de empresa"
          aria-label="Empresa ativa"
        >
          {empresas.map((e) => (
            <option key={e.id} value={e.id}>
              {e.environment === 'demo' ? '🟣' : '🟢'} {e.nome || 'Empresa sem nome'}
            </option>
          ))}
        </select>

        {modo === 'remoto' && usuario && (
          <span className="topbar-usuario" title={`${usuario.email} — papel: ${papel}`}>
            {usuario.nome}
          </span>
        )}

        <SeletorTema />

        {/* Volta ao portão de entrada. Não apaga nada — só desfaz a escolha de empresa. */}
        <button className="btn btn-sm" onClick={sairDoWorkspace} title="Trocar de empresa" aria-label="Trocar de empresa">
          <DoorOpen size={13} aria-hidden />
          <span className="rotulo-conta">Trocar de empresa</span>
        </button>

        {modo === 'remoto' && (
          <button className="btn btn-sm" onClick={() => void encerrarSessao()} title="Sair da conta" aria-label="Sair da conta">
            <LogOut size={13} aria-hidden />
            <span className="rotulo-conta">Sair da conta</span>
          </button>
        )}
    </>
  );

  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className="topbar-crumb">Jornada360 / {workspace.company.nome || 'empresa ainda sem nome'}</span>
        <span className="topbar-title">{title}</span>
      </div>
      {isDemo && <span className="env-banner-demo">🟣 AMBIENTE DEMONSTRAÇÃO<span className="env-banner-demo__longo"> — dados fictícios</span></span>}
      {celular ? (
        <ContaMobile nome={usuario?.nome ?? 'Conta'}>{controles}</ContaMobile>
      ) : (
        <div className="topbar-controls">{controles}</div>
      )}
    </header>
  );
}
