/* Dublê do Firebase para os testes de INTERFACE.
 *
 * POR QUE UM DUBLÊ: estes testes verificam COMO A INTERFACE REAGE — mostrar o portão, cair no login
 * quando a sessão acaba, explicar uma empresa suspensa. Provocar isso no Firebase de verdade seria
 * lento e frágil. O que o Firebase decide (quem pode ler o quê) é verificado à parte, contra o
 * emulador: `npm run test:regras`. O fluxo de convite é verificado em firebase/convites.test.ts.
 *
 * Este módulo substitui três coisas: `firebase/config` (configurado ou não), `firebase/auth`
 * (sessão e login) e `data/conjuntoRemoto` (os dados da empresa). Tudo é controlado por `estado`. */
import type { EstadoEmpresa } from '../data/tipos';
import { workspace } from './fixtures';

export interface UsuarioFalso { id: string; email: string; nome: string }
export interface TenantFalso {
  id: string;
  nome: string;
  environment: 'real' | 'demo';
  papel: string;
  permissoes: string[];
  status?: 'ativa' | 'suspensa';
}

export const USUARIO: UsuarioFalso = { id: 'uid-1', email: 'ana@empresa.test', nome: 'Ana Analista' };

export const PERMISSOES_ADMIN = [
  'config:ler', 'config:escrever', 'usuarios:gerir', 'dados:ler', 'dados:escrever',
  'pendencia:ler', 'pendencia:tratar', 'pendencia:revisar', 'auditoria:ler',
  'relatorio:exportar', 'tenant:excluir',
];

export function tenant(over: Partial<TenantFalso> = {}): TenantFalso {
  return { id: 'ten-1', nome: 'Empresa Alpha', environment: 'real', papel: 'administrador', permissoes: PERMISSOES_ADMIN, ...over };
}

type CarregarTudo = (workspaceId: string) => Promise<EstadoEmpresa>;
type Ouvinte = (user: { uid: string } | null) => void;

interface Estado {
  configurado: boolean;
  sessao: { usuario: UsuarioFalso; tenants: TenantFalso[] } | null;
  /** Se definido, o próximo `entrar` falha com esta mensagem (formato de erro do Firebase). */
  erroDeLogin: string | null;
  /** Conta aceita no login falso. */
  contaValida: { email: string; senha: string } | null;
  tenantsNoLogin: TenantFalso[];
  ouvintes: Set<Ouvinte>;
  carregarTudo: CarregarTudo;
  pedidosDeDados: string[];
}

export function dadosDaEmpresa(over: Partial<EstadoEmpresa> & { papel?: string; permissoes?: string[] } = {}): EstadoEmpresa {
  return {
    config: workspace({ id: 'ten-1', environment: 'real' }),
    dias: [],
    pendencias: [],
    auditoria: [],
    versao: 'v1',
    papel: 'administrador',
    permissoes: PERMISSOES_ADMIN,
    ...over,
  };
}

export const estado: Estado = {
  configurado: true,
  sessao: null,
  erroDeLogin: null,
  contaValida: null,
  tenantsNoLogin: [],
  ouvintes: new Set(),
  carregarTudo: async () => dadosDaEmpresa(),
  pedidosDeDados: [],
};

export function resetar() {
  estado.configurado = true;
  estado.sessao = null;
  estado.erroDeLogin = null;
  estado.contaValida = null;
  estado.tenantsNoLogin = [];
  estado.ouvintes = new Set();
  estado.carregarTudo = async () => dadosDaEmpresa();
  estado.pedidosDeDados = [];
}

/* ---------------------------------------------------------------- cenários */

/** Visitante sem sessão. */
export function cenarioVisitante() {
  resetar();
}

/** Usuário já com sessão válida ao abrir a página. */
export function cenarioAutenticado(opcoes: { tenants?: TenantFalso[]; dados?: Partial<EstadoEmpresa> } = {}) {
  resetar();
  estado.sessao = { usuario: USUARIO, tenants: opcoes.tenants ?? [tenant()] };
  if (opcoes.dados) estado.carregarTudo = async () => dadosDaEmpresa(opcoes.dados);
}

/** Aceita este e-mail/senha no login e devolve estas empresas. */
export function aceitarLogin(email: string, senha: string, tenants: TenantFalso[] = [tenant()]) {
  estado.contaValida = { email, senha };
  estado.tenantsNoLogin = tenants;
}

/** Simula o Firebase avisando que a sessão acabou (token revogado, logout em outra aba). */
export function derrubarSessao() {
  estado.sessao = null;
  for (const o of estado.ouvintes) o(null);
}

/* ---------------------------------------------------------------- módulos substitutos */

export const moduloConfig = {
  get firebaseConfigurado() { return estado.configurado; },
  auth: null,
  db: null,
  default: null,
};

export const moduloAuth = {
  observarAuth(callback: Ouvinte) {
    estado.ouvintes.add(callback);
    // Assíncrono, como o Firebase real (a sessão vem do IndexedDB).
    setTimeout(() => callback(estado.sessao ? { uid: estado.sessao.usuario.id } : null), 0);
    return () => { estado.ouvintes.delete(callback); };
  },
  async quemSouEu() {
    return estado.sessao ? { usuario: estado.sessao.usuario, tenants: estado.sessao.tenants } : null;
  },
  async entrar(email: string, senha: string) {
    const conta = estado.contaValida;
    if (estado.erroDeLogin || !conta || conta.email !== email.trim().toLowerCase() || conta.senha !== senha) {
      throw new Error(estado.erroDeLogin ?? 'Firebase: Error (auth/invalid-credential).');
    }
    estado.sessao = { usuario: { ...USUARIO, email: conta.email }, tenants: estado.tenantsNoLogin };
    return { usuario: estado.sessao.usuario, tenants: estado.sessao.tenants };
  },
  async entrarComGoogle() { throw new Error('não usado nos testes'); },
  async registrar() { throw new Error('não usado nos testes'); },
  async sair() { estado.sessao = null; },
  async criarEmpresaRemota() { throw new Error('não usado nos testes'); },
  async resgatarConviteFirestore() { return estado.sessao?.tenants ?? []; },
  async aceitarConviteFirestore() { throw new Error('não usado nos testes'); },
  async carregarTenants() { return estado.sessao?.tenants ?? []; },
  async pedirRecuperacao() { return { ok: true as const, mensagem: '' }; },
  async verificarLinkRecuperacao() { return ''; },
  async redefinirSenha() {},
};

/* Conjunto remoto falso: só `carregarTudo` tem comportamento; qualquer outro método é um no-op
 * assíncrono, o bastante para as telas montarem sem Firestore. */
export const moduloConjunto = {
  criarConjuntoRemoto() {
    const base: Record<string, unknown> = {
      modo: 'remoto',
      carregarTudo: (workspaceId: string) => {
        estado.pedidosDeDados.push(workspaceId);
        return estado.carregarTudo(workspaceId);
      },
    };
    return new Proxy(base, {
      get: (alvo, prop: string) => (prop in alvo ? alvo[prop] : async () => []),
    });
  },
};
