/* Testes de INTERFACE dos fluxos críticos, sobre o Firebase.
 *
 * O que estes testes protegem, e que nenhum teste de regra de negócio protege: a pessoa certa
 * vendo a tela certa. Um erro aqui não é um número errado — é alguém entrando sem sessão, ou
 * ficando preso fora do sistema, ou vendo dados de uma empresa que não é dele.
 *
 * O Firebase é substituído por um dublê (src/testing/firebaseFalso.ts). Quem pode ler o quê no
 * Firestore é testado à parte, no emulador (`npm run test:regras`); o fluxo de convite, em
 * firebase/convites.test.ts. Aqui só se testa como a TELA reage.
 *
 * Cobertura deliberada: portão de entrada, login, logout, guarda de rota, escolha de empresa,
 * carregamento, falha ao carregar, sessão derrubada, empresa suspensa, permissões e demonstração.
 * Não se testa aparência: nada aqui verifica cor, espaçamento ou existência de `<div>`. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('./firebase/config', async () => (await import('./testing/firebaseFalso')).moduloConfig);
vi.mock('./firebase/auth', async () => (await import('./testing/firebaseFalso')).moduloAuth);
vi.mock('./data/conjuntoRemoto', async () => (await import('./testing/firebaseFalso')).moduloConjunto);

import App from './App';
import { ErroApi } from './api/client';
import {
  aceitarLogin,
  cenarioAutenticado,
  cenarioVisitante,
  dadosDaEmpresa,
  derrubarSessao,
  estado,
  resetar,
  tenant,
} from './testing/firebaseFalso';

/* "Dashboard Executivo" aparece três vezes na tela montada (link da barra lateral, título da barra
 * superior e cabeçalho da página). Buscar pelo CABEÇALHO é o que responde à pergunta certa: a
 * página abriu, e não apenas o link existe em algum menu. */
function esperarSistemaAberto() {
  return screen.findByRole('heading', { name: 'Dashboard Executivo', level: 1 }, { timeout: 3000 });
}

/* Configurações é uma rota carregada sob demanda: o clique no menu inicia o download do pedaço da
 * aplicação, e a aba só existe depois disso. Esperar pela aba (e não pelo clique) é o que torna
 * este caminho estável. */
async function abrirAbaDeConfiguracoes(nome: string) {
  await userEvent.click(screen.getByRole('link', { name: 'Configurações' }));
  const aba = await screen.findByRole('button', { name: nome }, { timeout: 3000 });
  await userEvent.click(aba);
}

async function entrarNaEmpresa(nome = 'Empresa Alpha') {
  await userEvent.click(await screen.findByText(nome));
}

beforeEach(() => {
  localStorage.clear();
  resetar();
  window.history.pushState({}, '', '/bem-vindo');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/* ---------------------------------------------------------------- visitante */

describe('portão de entrada', () => {
  it('mostra os três caminhos e NÃO coloca ninguém dentro de uma empresa', async () => {
    cenarioVisitante();
    render(<App />);

    expect(await screen.findByText('Criar minha empresa')).toBeDefined();
    expect(screen.getByText('Ver demonstração')).toBeDefined();
    expect(screen.getByText('Já tenho acesso')).toBeDefined();
    /* A barra lateral só existe dentro do sistema. Vê-la aqui significaria ter entrado sem escolher. */
    expect(screen.queryByRole('heading', { name: 'Dashboard Executivo', level: 1 })).toBeNull();
    expect(estado.pedidosDeDados).toEqual([]);
  });

  it('sem Firebase configurado, diz isso em vez de deixar botões mortos sem explicação', async () => {
    cenarioVisitante();
    estado.configurado = false;
    render(<App />);

    expect(await screen.findByText(/Servidor não encontrado/i)).toBeDefined();
    /* A demonstração é local: ela continua disponível justamente quando o Firebase não está. */
    expect(screen.getByText('Ver demonstração')).toBeDefined();
  });
});

/* ---------------------------------------------------------------- login */

describe('login', () => {
  async function irParaOLogin() {
    render(<App />);
    await userEvent.click(await screen.findByText('Já tenho acesso'));
  }

  it('entra com e-mail e senha e passa a mostrar as empresas da conta', async () => {
    cenarioVisitante();
    aceitarLogin('ana@empresa.test', 'senha-forte-123');

    await irParaOLogin();
    await userEvent.type(await screen.findByLabelText('E-mail'), 'ana@empresa.test');
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-forte-123');
    await userEvent.click(screen.getByRole('button', { name: /Entrar/i }));

    expect(await screen.findByText(/Olá,/)).toBeDefined();
    expect(screen.getByText('Empresa Alpha')).toBeDefined();
  });

  it('o e-mail digitado com maiúsculas e espaços ainda entra (é normalizado)', async () => {
    cenarioVisitante();
    aceitarLogin('ana@empresa.test', 'senha-forte-123');

    await irParaOLogin();
    await userEvent.type(await screen.findByLabelText('E-mail'), '  Ana@Empresa.Test ');
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-forte-123');
    await userEvent.click(screen.getByRole('button', { name: /Entrar/i }));

    expect(await screen.findByText(/Olá,/)).toBeDefined();
  });

  it('mostra a recusa sem revelar se o e-mail existe', async () => {
    cenarioVisitante();
    aceitarLogin('ana@empresa.test', 'senha-forte-123');

    await irParaOLogin();
    await userEvent.type(await screen.findByLabelText('E-mail'), 'ana@empresa.test');
    await userEvent.type(screen.getByLabelText('Senha'), 'errada12345');
    await userEvent.click(screen.getByRole('button', { name: /Entrar/i }));

    const erro = await screen.findByRole('alert');
    expect(erro.textContent).toBe('E-mail ou senha incorretos.');
    /* Nunca "e-mail não cadastrado": distinguir permitiria descobrir quem tem conta. */
    expect(erro.textContent).not.toMatch(/não cadastrado|não existe/i);
  });

  it('nunca guarda a senha nem o token no armazenamento do navegador', async () => {
    cenarioVisitante();
    aceitarLogin('ana@empresa.test', 'senha-forte-123');

    await irParaOLogin();
    await userEvent.type(await screen.findByLabelText('E-mail'), 'ana@empresa.test');
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-forte-123');
    await userEvent.click(screen.getByRole('button', { name: /Entrar/i }));
    await screen.findByText(/Olá,/);

    const tudo = JSON.stringify(Object.entries(localStorage));
    expect(tudo).not.toContain('senha-forte-123');
    expect(tudo).not.toMatch(/token/i);
  });

  it('quem não tem nenhuma empresa vinculada entra no portão, não numa empresa qualquer', async () => {
    /* É o caso do usuário convidado cujo vínculo nunca foi gravado: antes ficava sem dado e sem
     * explicação. Agora o portão mostra que não há empresa e oferece os caminhos. */
    cenarioVisitante();
    aceitarLogin('ana@empresa.test', 'senha-forte-123', []);

    await irParaOLogin();
    await userEvent.type(await screen.findByLabelText('E-mail'), 'ana@empresa.test');
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-forte-123');
    await userEvent.click(screen.getByRole('button', { name: /Entrar/i }));

    expect(await screen.findByText(/Olá,/)).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Dashboard Executivo', level: 1 })).toBeNull();
    expect(estado.pedidosDeDados).toEqual([]);
  });
});

/* ---------------------------------------------------------------- guarda de rota */

describe('guarda de rota', () => {
  it('não monta o sistema para quem não está autenticado, mesmo indo direto na URL', async () => {
    cenarioVisitante();

    window.history.pushState({}, '', '/configuracoes');
    render(<App />);

    expect(await screen.findByText('Criar minha empresa')).toBeDefined();
    expect(screen.queryByText('Configurações')).toBeNull();
  });

  /* A empresa ativa guardada no navegador não é autorização: se a conta não tem mais acesso a ela,
   * o certo é voltar ao portão, não tentar carregar e mostrar erro. */
  it('descarta a empresa salva localmente quando ela não pertence mais à conta', async () => {
    localStorage.setItem('jornada360:activeWorkspaceId', 'ten-de-outra-pessoa');
    cenarioAutenticado();

    render(<App />);

    expect(await screen.findByText(/Olá,/)).toBeDefined();
    expect(localStorage.getItem('jornada360:activeWorkspaceId')).toBeNull();
    expect(estado.pedidosDeDados).not.toContain('ten-de-outra-pessoa');
  });

  it('as páginas públicas continuam abertas sem sessão', async () => {
    cenarioVisitante();

    window.history.pushState({}, '', '/portfolio');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Portfólio' }, { timeout: 3000 })).toBeDefined();
  });
});

/* ---------------------------------------------------------------- empresa ativa */

describe('empresa ativa', () => {
  it('entra na empresa escolhida e carrega o dado dela do banco', async () => {
    cenarioAutenticado();
    render(<App />);

    await entrarNaEmpresa();

    expect(await esperarSistemaAberto()).toBeDefined();
    /* O cadastro veio do banco — nenhuma tela leu `localStorage` para montar isto. */
    expect(estado.pedidosDeDados).toContain('ten-1');
  });

  it('pede dados SÓ da empresa escolhida, nunca de outra da mesma conta', async () => {
    cenarioAutenticado({ tenants: [tenant(), tenant({ id: 'ten-2', nome: 'Empresa Beta' })] });
    render(<App />);

    await entrarNaEmpresa('Empresa Alpha');
    await esperarSistemaAberto();

    expect(new Set(estado.pedidosDeDados)).toEqual(new Set(['ten-1']));
  });

  it('mostra o seletor com as empresas da conta mais a demonstração', async () => {
    cenarioAutenticado({ tenants: [tenant(), tenant({ id: 'ten-2', nome: 'Empresa Beta' })] });
    render(<App />);
    await entrarNaEmpresa();
    await esperarSistemaAberto();

    const opcoes = [...document.querySelectorAll('.topbar option')].map((o) => o.textContent);
    expect(opcoes.some((t) => t?.includes('Empresa Alpha'))).toBe(true);
    expect(opcoes.some((t) => t?.includes('Empresa Beta'))).toBe(true);
    expect(opcoes.some((t) => t?.includes('Demo'))).toBe(true);
  });
});

/* ---------------------------------------------------------------- estados de carregamento e falha */

describe('estados de carregamento e falha', () => {
  it('mostra que está carregando enquanto o dado da empresa não chegou', async () => {
    cenarioAutenticado();
    /* Segura o cadastro para que o estado de carregamento fique visível. */
    let liberar: () => void = () => {};
    const espera = new Promise<void>((r) => { liberar = r; });
    estado.carregarTudo = async () => {
      await espera;
      return dadosDaEmpresa();
    };

    render(<App />);
    await entrarNaEmpresa();

    expect(await screen.findByText(/Carregando os dados da empresa/i)).toBeDefined();
    liberar();
    expect(await esperarSistemaAberto()).toBeDefined();
  });

  it('quando o banco falha ao atualizar, explica e oferece voltar — não mostra tela vazia', async () => {
    cenarioAutenticado();
    render(<App />);
    await entrarNaEmpresa();
    await esperarSistemaAberto();

    estado.carregarTudo = async () => { throw new Error('Firestore indisponível no momento.'); };
    await userEvent.click(screen.getByTitle(/Buscar as alterações mais recentes/i));

    expect(await screen.findByText(/Não foi possível carregar/i)).toBeDefined();
    expect(screen.getByText(/Firestore indisponível no momento/i)).toBeDefined();
    expect(screen.getByText(/Voltar para a escolha de empresa/i)).toBeDefined();
  });

  it('permissão negada pelo banco aparece como explicação, não como tela vazia', async () => {
    cenarioAutenticado();
    estado.carregarTudo = async () => {
      throw new ErroApi('permissao', 'Missing or insufficient permissions.', 403);
    };
    render(<App />);
    await entrarNaEmpresa();

    expect(await screen.findByText(/Seu perfil não permite/i, undefined, { timeout: 3000 })).toBeDefined();
    expect(screen.getByText(/Voltar para a escolha de empresa/i)).toBeDefined();
  });

  /* Sessão que cai no meio do uso precisa levar de volta ao login. Sem isso a tela ficaria montada
   * com dado velho e todo clique falharia em silêncio. */
  it('derruba a sessão quando o Firebase informa que o usuário saiu', async () => {
    cenarioAutenticado();
    render(<App />);
    await entrarNaEmpresa();
    await esperarSistemaAberto();

    derrubarSessao();

    await waitFor(
      () => expect(screen.queryByRole('heading', { name: 'Dashboard Executivo', level: 1 })).toBeNull(),
      { timeout: 3000 },
    );
    expect(await screen.findByText('Criar minha empresa')).toBeDefined();
    expect(localStorage.getItem('jornada360:activeWorkspaceId')).toBeNull();
  });
});

/* ---------------------------------------------------------------- RBAC na interface */

describe('permissões na interface', () => {
  it('quem não pode escrever no cadastro não recebe o botão de adicionar habilitado', async () => {
    /* Auditor: lê e exporta, nunca altera. As regras do Firestore recusariam de qualquer forma —
     * isto é conveniência, para não oferecer o que vai ser negado. */
    const permissoes = ['config:ler', 'dados:ler', 'pendencia:ler', 'auditoria:ler', 'relatorio:exportar'];
    cenarioAutenticado({
      tenants: [tenant({ papel: 'auditor', permissoes })],
      dados: { papel: 'auditor', permissoes },
    });

    render(<App />);
    await entrarNaEmpresa();
    await esperarSistemaAberto();

    await abrirAbaDeConfiguracoes('Setores');

    const adicionar = await screen.findByRole('button', { name: 'Adicionar' }, { timeout: 3000 });
    expect((adicionar as HTMLButtonElement).disabled).toBe(true);
  });

  it('administrador recebe o botão habilitado', async () => {
    cenarioAutenticado();
    render(<App />);
    await entrarNaEmpresa();
    await esperarSistemaAberto();

    await abrirAbaDeConfiguracoes('Setores');

    const adicionar = await screen.findByRole('button', { name: 'Adicionar' }, { timeout: 3000 });
    expect((adicionar as HTMLButtonElement).disabled).toBe(false);
  });

  it('colaborador (só lê pendências) não vê o menu de configurações habilitado para escrever', async () => {
    cenarioAutenticado({
      tenants: [tenant({ papel: 'colaborador', permissoes: ['pendencia:ler'] })],
      dados: { papel: 'colaborador', permissoes: ['pendencia:ler'] },
    });
    render(<App />);
    await entrarNaEmpresa();
    await esperarSistemaAberto();

    await abrirAbaDeConfiguracoes('Setores');

    const adicionar = await screen.findByRole('button', { name: 'Adicionar' }, { timeout: 3000 });
    expect((adicionar as HTMLButtonElement).disabled).toBe(true);
  });
});

/* ---------------------------------------------------------------- demonstração */

describe('demonstração', () => {
  it('abre sem conta e sem Firebase', async () => {
    cenarioVisitante();
    estado.configurado = false;
    render(<App />);

    await userEvent.click(await screen.findByText('Ver demonstração'));

    expect(await esperarSistemaAberto()).toBeDefined();
    expect(screen.getByText(/AMBIENTE DEMONSTRAÇÃO/)).toBeDefined();
  });

  it('não consulta nenhuma empresa no banco — é inteiramente local', async () => {
    cenarioAutenticado();
    render(<App />);
    await userEvent.click(await screen.findByText('Ver demonstração'));
    await esperarSistemaAberto();

    expect(estado.pedidosDeDados).toEqual([]);
  });
});

/* ---------------------------------------------------------------- empresa suspensa */

describe('empresa suspensa', () => {
  it('aparece na lista, marcada, em vez de sumir', async () => {
    /* Sumir seria lido como "minha empresa foi excluída". A pessoa precisa ver que ela existe e
     * que o acesso é que está pausado. */
    cenarioAutenticado({ tenants: [tenant({ status: 'suspensa' })] });

    render(<App />);

    expect(await screen.findByText('Empresa Alpha')).toBeDefined();
    expect(screen.getByText(/dados estão preservados/i)).toBeDefined();
  });

  it('traduz a recusa por empresa suspensa em explicação, não em "acesso negado"', async () => {
    cenarioAutenticado({ tenants: [tenant({ status: 'suspensa' })] });
    estado.carregarTudo = async () => {
      throw new ErroApi(
        'permissao',
        'O acesso desta empresa está suspenso. Seus dados estão preservados — fale com o Jornada360 para reativar.',
        403,
      );
    };

    render(<App />);
    await entrarNaEmpresa();

    expect(await screen.findByText(/acesso desta empresa está suspenso/i, undefined, { timeout: 3000 })).toBeDefined();
    expect(screen.queryByText(/Seu perfil não permite/i)).toBeNull();

    /* E dá para sair de lá. Sem limpar o erro ao soltar a empresa, o botão parecia não funcionar:
     * a tela de erro voltava a se desenhar por cima do portão. */
    await userEvent.click(screen.getByRole('button', { name: /Voltar para a escolha de empresa/i }));
    expect(await screen.findByText('Ver demonstração')).toBeDefined();
  });
});

/* ---------------------------------------------------------------- criação de conta */

describe('abertura do cadastro', () => {
  it('o portão oferece criar empresa, já que o cadastro com Firebase é aberto', async () => {
    cenarioVisitante();
    render(<App />);

    expect(await screen.findByText('Criar minha empresa')).toBeDefined();
    /* O texto de "programa piloto" só aparece quando o cadastro está fechado. */
    expect(screen.queryByText(/Programa piloto/i)).toBeNull();
  });
});
