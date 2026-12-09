import { useGravacao } from '../../data/useRecurso';
import { useSearchParams } from 'react-router-dom';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import { EmpresaTab } from './EmpresaTab';
import { UnidadesTab } from './UnidadesTab';
import { SetoresTab } from './SetoresTab';
import { ColaboradoresTab } from './ColaboradoresTab';
import { EscalasTab } from './EscalasTab';
import { RegrasTab } from './RegrasTab';
import { IntegracoesTab } from './IntegracoesTab';
import { UsuariosTab } from './UsuariosTab';
import { EmpresasTab } from './EmpresasTab';
import { MigracaoTab } from './MigracaoTab';
import { ConfigAbas, type GrupoAbas } from './ConfigAbas';

/* Cadastros do dia a dia primeiro; quem controla o acesso depois; o que é técnico (integração e
 * migração) fica separado, para não parecer um cadastro a mais. */
const GRUPOS: GrupoAbas[] = [
  {
    titulo: 'Cadastros',
    abas: [
      { id: 'empresa', label: 'Empresa' },
      { id: 'unidades', label: 'Unidades' },
      { id: 'setores', label: 'Setores' },
      { id: 'colaboradores', label: 'Colaboradores' },
      { id: 'escalas', label: 'Escalas' },
      { id: 'regras', label: 'Regras' },
    ],
  },
  {
    titulo: 'Acesso',
    abas: [
      { id: 'usuarios', label: 'Usuários' },
      { id: 'empresas', label: 'Empresas' },
    ],
  },
  {
    titulo: 'Técnico',
    abas: [
      { id: 'integracoes', label: 'Integrações' },
      { id: 'migracao', label: 'Migrar dados locais' },
    ],
  },
];

const IDS_VALIDOS = GRUPOS.flatMap((g) => g.abas.map((a) => a.id));
type TabId = 'empresas' | 'empresa' | 'unidades' | 'setores' | 'colaboradores' | 'escalas' | 'regras' | 'integracoes' | 'usuarios' | 'migracao';

function ehTabValida(valor: string | null): valor is TabId {
  return !!valor && IDS_VALIDOS.includes(valor);
}

export default function Configuracoes() {
  const { workspace, gravar, recarregar, pode } = useWorkspace();

  /* Um estado de gravação para a tela inteira: só um formulário está ativo por vez, e ter um por
   * aba seria oito cópias do mesmo comportamento. */
  const gravacao = useGravacao();
  const podeEditar = pode('config:escrever');
  const props = { workspace, gravar, gravacao, recarregar, podeEditar };

  /* A aba ativa vive na URL (`?aba=`): o painel de onboarding leva direto ao passo certo, recarregar
   * a página mantém o lugar e o endereço pode ser compartilhado. Trocar de aba SUBSTITUI a entrada
   * do histórico, para o botão Voltar não virar um histórico de cliques em aba. */
  const [searchParams, setSearchParams] = useSearchParams();
  const abaDaUrl = searchParams.get('aba');
  const tab: TabId = ehTabValida(abaDaUrl) ? abaDaUrl : 'empresa';
  const setTab = (id: string) => setSearchParams({ aba: id }, { replace: true });

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Configurações</h1>
          <p className="page-subtitle">
            Empresa, unidades, setores, colaboradores, escalas e regras — nada disso fica fixo no código. Você está editando{' '}
            <b>{workspace.company.nome || workspace.id}</b>; as demais empresas não são afetadas.
          </p>
        </div>
      </div>

      <ConfigAbas grupos={GRUPOS} ativa={tab} aoEscolher={setTab} idPainel="painel-config" />

      <div id="painel-config" role="tabpanel" aria-labelledby={`aba-${tab}`} tabIndex={-1}>
      {tab === 'empresas' && <EmpresasTab />}
      {tab === 'empresa' && <EmpresaTab {...props} />}
      {tab === 'unidades' && <UnidadesTab {...props} />}
      {tab === 'setores' && <SetoresTab {...props} />}
      {tab === 'colaboradores' && <ColaboradoresTab {...props} />}
      {tab === 'escalas' && <EscalasTab {...props} />}
      {tab === 'regras' && <RegrasTab {...props} />}
      {tab === 'integracoes' && <IntegracoesTab {...props} />}
      {tab === 'usuarios' && <UsuariosTab {...props} />}
      {tab === 'migracao' && <MigracaoTab />}
      </div>
    </>
  );
}
