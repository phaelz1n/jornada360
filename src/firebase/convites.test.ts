/* Testes do fluxo de convite (firebase/auth.ts) contra um Firestore em memória.
 *
 * O que protegem: o bug em que um membro convidado entrava e não via empresa nenhuma, porque o
 * vínculo era gravado com o e-mail como ID em vez do UID. Aqui o convite é aceito e a empresa tem de
 * aparecer em carregarTenants — o mesmo caminho do login. As REGRAS de segurança do Firestore não
 * são exercitadas aqui (isso exige o emulador); estes testes cobrem a lógica do cliente. */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const banco = new Map<string, Record<string, unknown>>();
const usuarioAtual: { uid: string; email: string; displayName: string | null } = { uid: '', email: '', displayName: null };
let proximoUid = 1;

vi.mock('./config', () => ({
  auth: { get currentUser() { return usuarioAtual.uid ? usuarioAtual : null; } },
  db: {},
}));

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(async (_a: unknown, email: string) => {
    if ([...banco.keys()].some((k) => k === `__conta__/${email}`)) {
      throw Object.assign(new Error('x'), { code: 'auth/email-already-in-use' });
    }
    banco.set(`__conta__/${email}`, {});
    Object.assign(usuarioAtual, { uid: `uid-${proximoUid++}`, email, displayName: null });
    return { user: usuarioAtual };
  }),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  verifyPasswordResetCode: vi.fn(),
  confirmPasswordReset: vi.fn(),
  onAuthStateChanged: vi.fn(),
  updateProfile: vi.fn(async (_u: unknown, p: { displayName: string }) => { usuarioAtual.displayName = p.displayName; }),
  GoogleAuthProvider: class {},
  signInWithPopup: vi.fn(),
}));

vi.mock('firebase/firestore', () => {
  const caminho = (...partes: string[]) => partes.join('/');
  return {
    doc: (_db: unknown, ...partes: string[]) => ({ path: caminho(...partes), id: partes[partes.length - 1] }),
    collection: (_db: unknown, ...partes: string[]) => ({ path: caminho(...partes), colecao: true }),
    getDoc: async (ref: { path: string }) => ({
      exists: () => banco.has(ref.path),
      data: () => banco.get(ref.path),
    }),
    setDoc: async (ref: { path: string }, dados: Record<string, unknown>) => { banco.set(ref.path, dados); },
    updateDoc: async (ref: { path: string }, dados: Record<string, unknown>) => {
      banco.set(ref.path, { ...(banco.get(ref.path) ?? {}), ...dados });
    },
    getDocs: async (ref: { path: string }) => {
      const prefixo = `${ref.path}/`;
      const docs = [...banco.entries()]
        .filter(([k]) => k.startsWith(prefixo) && !k.slice(prefixo.length).includes('/'))
        .map(([k, v]) => ({ id: k.slice(prefixo.length), data: () => v }));
      return { docs, empty: docs.length === 0 };
    },
    query: (ref: unknown) => ref,
    where: () => ({}),
    serverTimestamp: () => 'agora',
  };
});

import {
  aceitarConviteFirestore,
  resgatarConviteFirestore,
  carregarTenants,
} from './auth';

function semear(codigo: string, extra: Record<string, unknown> = {}) {
  banco.set('tenants/t1', { nome: 'Transpinho', environment: 'real', status: 'ativa', criadoPor: 'uid-admin' });
  banco.set(`convites/${codigo}`, {
    tenantId: 't1',
    email: 'rh@transpinho.com',
    papel: 'rh',
    expiraEm: new Date(Date.now() + 86_400_000).toISOString(),
    aceitoEm: null,
    ...extra,
  });
}

beforeEach(() => {
  banco.clear();
  proximoUid = 1;
  Object.assign(usuarioAtual, { uid: '', email: '', displayName: null });
});

describe('convite — conta nova', () => {
  it('cria a conta com o e-mail do convite e a empresa aparece no login seguinte', async () => {
    semear('ABC123');
    const r = await aceitarConviteFirestore({ codigo: 'abc123', nome: 'Ana RH', senha: 'senha-forte-1' });

    expect(r.usuario.email).toBe('rh@transpinho.com');
    expect(r.tenants).toHaveLength(1);
    expect(r.tenants[0]).toMatchObject({ id: 't1', papel: 'rh' });

    // o mesmo caminho do login: o índice por UID precisa existir
    const doLogin = await carregarTenants(r.usuario.id);
    expect(doLogin.map((t) => t.id)).toEqual(['t1']);
  });

  it('grava o vínculo com o UID como ID, nunca com o e-mail', async () => {
    semear('ABC123');
    const r = await aceitarConviteFirestore({ codigo: 'ABC123', nome: 'Ana', senha: 'senha-forte-1' });
    expect(banco.has(`tenants/t1/memberships/${r.usuario.id}`)).toBe(true);
    expect([...banco.keys()].some((k) => k.includes('rh_transpinho_com'))).toBe(false);
    expect(banco.get(`tenants/t1/memberships/${r.usuario.id}`)).toMatchObject({ papel: 'rh', conviteCodigo: 'ABC123' });
  });

  it('marca o convite como aceito e impede um segundo uso', async () => {
    semear('ABC123');
    await aceitarConviteFirestore({ codigo: 'ABC123', nome: 'Ana', senha: 'senha-forte-1' });
    expect(banco.get('convites/ABC123')?.aceitoEm).toBe('agora');
    await expect(aceitarConviteFirestore({ codigo: 'ABC123', nome: 'Outro', senha: 'senha-forte-1' }))
      .rejects.toThrow(/já foi utilizado/);
  });

  it('recusa convite inexistente, expirado e código com barra', async () => {
    await expect(aceitarConviteFirestore({ codigo: 'NAOEXISTE', nome: 'A', senha: 'x' })).rejects.toThrow(/não encontrado/);
    semear('VELHO', { expiraEm: new Date(Date.now() - 1000).toISOString() });
    await expect(aceitarConviteFirestore({ codigo: 'VELHO', nome: 'A', senha: 'x' })).rejects.toThrow(/expirou/);
    await expect(aceitarConviteFirestore({ codigo: 'a/b', nome: 'A', senha: 'x' })).rejects.toThrow(/inválido/);
  });

  it('orienta quem já tem conta com o e-mail do convite', async () => {
    semear('ABC123');
    banco.set('__conta__/rh@transpinho.com', {});
    await expect(aceitarConviteFirestore({ codigo: 'ABC123', nome: 'Ana', senha: 'senha-forte-1' }))
      .rejects.toThrow(/Já existe uma conta/);
  });
});

describe('convite — usuário já logado', () => {
  it('vincula a conta logada à empresa', async () => {
    semear('ABC123');
    Object.assign(usuarioAtual, { uid: 'uid-rh', email: 'RH@Transpinho.com' }); // caixa diferente
    const tenants = await resgatarConviteFirestore('ABC123');
    expect(tenants.map((t) => t.id)).toEqual(['t1']);
    expect(banco.has('tenants/t1/memberships/uid-rh')).toBe(true);
  });

  it('recusa quando o convite é de outro e-mail', async () => {
    semear('ABC123');
    Object.assign(usuarioAtual, { uid: 'uid-x', email: 'outra@pessoa.com' });
    await expect(resgatarConviteFirestore('ABC123')).rejects.toThrow(/outro e-mail/);
    expect(banco.has('tenants/t1/memberships/uid-x')).toBe(false);
  });

  it('exige estar logado', async () => {
    semear('ABC123');
    await expect(resgatarConviteFirestore('ABC123')).rejects.toThrow(/Entre na sua conta/);
  });
});

describe('empresa excluída', () => {
  it('some da lista de empresas do usuário', async () => {
    banco.set('tenants/t1', { nome: 'X', status: 'excluida', criadoPor: 'u1' });
    banco.set('user_memberships/u1/tenants/t1', { tenantId: 't1', papel: 'administrador' });
    expect(await carregarTenants('u1')).toEqual([]);
  });
});
