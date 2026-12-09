/* Testes das regras do Firestore (firestore.rules) no emulador. */
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, query, where } from 'firebase/firestore';

let env: RulesTestEnvironment;

const T = 'empresa1';
const OUTRA = 'empresa2';
const EMAIL_RH = 'rh@transpinho.com';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-jornada360',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => { await env.cleanup(); });

/* Estado base: duas empresas, cada uma com admin e um membro de cada papel na empresa1. */
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const t of [T, OUTRA]) {
      await setDoc(doc(db, 'tenants', t), { nome: t, status: 'ativa', criadoPor: `admin-${t}` });
      await setDoc(doc(db, 'tenants', t, 'memberships', `admin-${t}`), { papel: 'administrador' });
      await setDoc(doc(db, 'tenants', t, 'config', 'workspace'), { company: { nome: t } });
      await setDoc(doc(db, 'tenants', t, 'time_records', '2026-08-01'), { snapshot: {} });
      await setDoc(doc(db, 'tenants', t, 'pendings', 'p1'), { status: 'aberta' });
      await setDoc(doc(db, 'tenants', t, 'audit_log', 'a1'), { acao: 'x' });
    }
    for (const papel of ['rh', 'gestor', 'auditor', 'colaborador']) {
      await setDoc(doc(db, 'tenants', T, 'memberships', `u-${papel}`), { papel });
    }
    await setDoc(doc(db, 'convites', 'COD1'), {
      tenantId: T, email: EMAIL_RH, papel: 'rh', aceitoEm: null, expiraEm: '2099-01-01T00:00:00.000Z',
    });
  });
});

const como = (uid: string, email = `${uid}@x.com`) => env.authenticatedContext(uid, { email }).firestore();
const anonimo = () => env.unauthenticatedContext().firestore();

describe('isolamento entre empresas', () => {
  it('quem não é membro não lê nada da empresa', async () => {
    const db = como('intruso');
    await assertFails(getDoc(doc(db, 'tenants', T)));
    await assertFails(getDoc(doc(db, 'tenants', T, 'config', 'workspace')));
    await assertFails(getDoc(doc(db, 'tenants', T, 'pendings', 'p1')));
    await assertFails(getDoc(doc(db, 'tenants', T, 'audit_log', 'a1')));
    await assertFails(getDocs(collection(db, 'tenants', T, 'memberships')));
  });

  it('o admin de uma empresa não acessa a outra', async () => {
    const db = como(`admin-${OUTRA}`);
    await assertFails(getDoc(doc(db, 'tenants', T, 'config', 'workspace')));
    await assertFails(setDoc(doc(db, 'tenants', T, 'pendings', 'x'), { status: 'aberta' }));
  });

  it('anônimo não lê nem escreve', async () => {
    const db = anonimo();
    await assertFails(getDoc(doc(db, 'tenants', T)));
    await assertFails(setDoc(doc(db, 'tenants', T, 'pendings', 'x'), {}));
  });

  it('ninguém se promove nem se vincula sem convite', async () => {
    const db = como('intruso');
    await assertFails(setDoc(doc(db, 'tenants', T, 'memberships', 'intruso'), { papel: 'administrador' }));
    await assertFails(setDoc(doc(como('u-rh'), 'tenants', T, 'memberships', 'u-rh'), { papel: 'administrador' }));
    await assertFails(updateDoc(doc(como('u-gestor'), 'tenants', T, 'memberships', 'u-gestor'), { papel: 'administrador' }));
  });
});

describe('papéis na empresa', () => {
  it('RH lê e escreve configuração, dados e pendências', async () => {
    const db = como('u-rh');
    await assertSucceeds(getDoc(doc(db, 'tenants', T, 'config', 'workspace')));
    await assertSucceeds(setDoc(doc(db, 'tenants', T, 'config', 'workspace'), { company: { nome: 'novo' } }));
    await assertSucceeds(setDoc(doc(db, 'tenants', T, 'time_records', '2026-08-02'), { snapshot: {} }));
    await assertSucceeds(setDoc(doc(db, 'tenants', T, 'pendings', 'p2'), { status: 'aberta' }));
    await assertSucceeds(updateDoc(doc(db, 'tenants', T), { configVersao: 'v2' }));
  });

  it('gestor trata pendências mas não altera configuração nem dados', async () => {
    const db = como('u-gestor');
    await assertSucceeds(setDoc(doc(db, 'tenants', T, 'pendings', 'p1'), { status: 'resolvida' }));
    await assertFails(setDoc(doc(db, 'tenants', T, 'config', 'workspace'), { company: { nome: 'x' } }));
    await assertFails(setDoc(doc(db, 'tenants', T, 'time_records', '2026-08-02'), { snapshot: {} }));
    await assertFails(getDoc(doc(db, 'tenants', T, 'audit_log', 'a1')));
  });

  it('auditor lê dados e auditoria, mas não escreve nada', async () => {
    const db = como('u-auditor');
    await assertSucceeds(getDoc(doc(db, 'tenants', T, 'time_records', '2026-08-01')));
    await assertSucceeds(getDoc(doc(db, 'tenants', T, 'audit_log', 'a1')));
    await assertFails(setDoc(doc(db, 'tenants', T, 'pendings', 'p1'), { status: 'x' }));
    await assertFails(setDoc(doc(db, 'tenants', T, 'config', 'workspace'), {}));
  });

  it('colaborador lê pendências e só isso', async () => {
    const db = como('u-colaborador');
    await assertSucceeds(getDoc(doc(db, 'tenants', T, 'pendings', 'p1')));
    await assertFails(getDoc(doc(db, 'tenants', T, 'time_records', '2026-08-01')));
    await assertFails(setDoc(doc(db, 'tenants', T, 'pendings', 'p1'), { status: 'x' }));
  });

  it('só administrador gerencia membros e exclui a empresa', async () => {
    await assertFails(updateDoc(doc(como('u-rh'), 'tenants', T, 'memberships', 'u-gestor'), { papel: 'rh' }));
    await assertSucceeds(updateDoc(doc(como(`admin-${T}`), 'tenants', T, 'memberships', 'u-gestor'), { papel: 'rh' }));
    await assertFails(deleteDoc(doc(como('u-rh'), 'tenants', T)));
    await assertSucceeds(deleteDoc(doc(como(`admin-${T}`), 'tenants', T)));
  });

  it('cada membro lê o próprio vínculo, mas não o dos outros', async () => {
    await assertSucceeds(getDoc(doc(como('u-rh'), 'tenants', T, 'memberships', 'u-rh')));
    await assertFails(getDoc(doc(como('u-rh'), 'tenants', T, 'memberships', 'u-gestor')));
  });
});

describe('auditoria append-only', () => {
  it('membro cria entradas; ninguém edita nem apaga, nem o admin', async () => {
    await assertSucceeds(addDoc(collection(como('u-gestor'), 'tenants', T, 'audit_log'), { acao: 'y' }));
    const adm = como(`admin-${T}`);
    await assertFails(updateDoc(doc(adm, 'tenants', T, 'audit_log', 'a1'), { acao: 'adulterada' }));
    await assertFails(deleteDoc(doc(adm, 'tenants', T, 'audit_log', 'a1')));
  });
});

describe('criação de empresa', () => {
  it('o criador cria a empresa, o próprio vínculo de admin e a config inicial', async () => {
    const db = como('novo');
    await assertSucceeds(setDoc(doc(db, 'tenants', 'nova'), { nome: 'Nova', criadoPor: 'novo', status: 'ativa' }));
    await assertSucceeds(setDoc(doc(db, 'tenants', 'nova', 'memberships', 'novo'), { papel: 'administrador' }));
    await assertSucceeds(setDoc(doc(db, 'user_memberships', 'novo', 'tenants', 'nova'), { tenantId: 'nova', papel: 'administrador' }));
    await assertSucceeds(setDoc(doc(db, 'tenants', 'nova', 'config', 'workspace'), { company: {} }));
  });

  it('não se cria empresa em nome de outro usuário', async () => {
    await assertFails(setDoc(doc(como('novo'), 'tenants', 'nova'), { nome: 'N', criadoPor: 'outro' }));
  });

  it('quem não criou a empresa não se vincula como admin a ela', async () => {
    await assertFails(setDoc(doc(como('novo'), 'tenants', OUTRA, 'memberships', 'novo'), { papel: 'administrador' }));
  });

  it('o criador acha a própria empresa pela consulta de fallback (criadoPor)', async () => {
    const db = como(`admin-${T}`);
    await assertSucceeds(getDocs(query(collection(db, 'tenants'), where('criadoPor', '==', `admin-${T}`))));
  });
});

describe('convites', () => {
  const vinculoDoConvite = (papel = 'rh', codigo = 'COD1') => ({ papel, email: EMAIL_RH, conviteCodigo: codigo });

  it('o convidado (e-mail igual) entra com o papel do convite', async () => {
    const db = como('uid-rh', EMAIL_RH);
    await assertSucceeds(getDoc(doc(db, 'convites', 'COD1')));
    await assertSucceeds(setDoc(doc(db, 'tenants', T, 'memberships', 'uid-rh'), vinculoDoConvite()));
    await assertSucceeds(updateDoc(doc(db, 'convites', 'COD1'), { aceitoEm: new Date(), aceitoPor: 'uid-rh' }));
    await assertSucceeds(getDoc(doc(db, 'tenants', T, 'config', 'workspace')));
  });

  it('e-mail em caixa diferente na conta ainda casa (token normalizado)', async () => {
    const db = como('uid-rh', 'RH@Transpinho.com');
    await assertSucceeds(setDoc(doc(db, 'tenants', T, 'memberships', 'uid-rh'), vinculoDoConvite()));
  });

  it('outro e-mail não usa o convite', async () => {
    const db = como('uid-x', 'outra@pessoa.com');
    await assertFails(setDoc(doc(db, 'tenants', T, 'memberships', 'uid-x'), vinculoDoConvite()));
  });

  it('não dá para pedir papel maior que o do convite', async () => {
    const db = como('uid-rh', EMAIL_RH);
    await assertFails(setDoc(doc(db, 'tenants', T, 'memberships', 'uid-rh'), vinculoDoConvite('administrador')));
  });

  it('o convite não vale para outra empresa', async () => {
    const db = como('uid-rh', EMAIL_RH);
    await assertFails(setDoc(doc(db, 'tenants', OUTRA, 'memberships', 'uid-rh'), vinculoDoConvite()));
  });

  it('convite já aceito não vale de novo', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'convites', 'COD1'), { aceitoEm: new Date() });
    });
    await assertFails(setDoc(doc(como('uid-rh', EMAIL_RH), 'tenants', T, 'memberships', 'uid-rh'), vinculoDoConvite()));
  });

  it('o vínculo só pode ser criado com o próprio UID', async () => {
    await assertFails(setDoc(doc(como('uid-rh', EMAIL_RH), 'tenants', T, 'memberships', 'outro-uid'), vinculoDoConvite()));
  });

  it('convite é lido por ID, mas não listado por não-admin', async () => {
    await assertSucceeds(getDoc(doc(anonimo(), 'convites', 'COD1')));
    await assertFails(getDocs(collection(como('intruso'), 'convites')));
    await assertFails(getDocs(query(collection(como('u-rh'), 'convites'), where('tenantId', '==', T))));
    await assertSucceeds(getDocs(query(collection(como(`admin-${T}`), 'convites'), where('tenantId', '==', T))));
  });

  it('só admin emite convite da própria empresa', async () => {
    const novo = { tenantId: T, email: 'a@b.com', papel: 'gestor', aceitoEm: null };
    await assertSucceeds(setDoc(doc(como(`admin-${T}`), 'convites', 'NOVO'), novo));
    await assertFails(setDoc(doc(como('u-rh'), 'convites', 'NOVO2'), novo));
    await assertFails(setDoc(doc(como(`admin-${OUTRA}`), 'convites', 'NOVO3'), novo));
  });

  it('o convidado não consegue adulterar o convite além de marcá-lo aceito', async () => {
    const db = como('uid-rh', EMAIL_RH);
    await assertFails(updateDoc(doc(db, 'convites', 'COD1'), { papel: 'administrador' }));
    await assertFails(updateDoc(doc(como('intruso'), 'convites', 'COD1'), { aceitoEm: new Date(), aceitoPor: 'intruso' }));
  });
});

describe('perfil e índice do usuário', () => {
  it('cada um acessa só o próprio', async () => {
    await assertSucceeds(setDoc(doc(como('u1'), 'users', 'u1'), { nome: 'A' }));
    await assertFails(getDoc(doc(como('u2'), 'users', 'u1')));
    await assertSucceeds(setDoc(doc(como('u1'), 'user_memberships', 'u1', 'tenants', T), { tenantId: T }));
    await assertFails(setDoc(doc(como('u2'), 'user_memberships', 'u1', 'tenants', T), { tenantId: T }));
  });
});

describe('feedback', () => {
  it('membro envia como si mesmo; só admin/RH leem', async () => {
    await assertSucceeds(addDoc(collection(como('u-colaborador'), 'tenants', T, 'feedback'), { userId: 'u-colaborador', mensagem: 'oi' }));
    await assertFails(addDoc(collection(como('u-colaborador'), 'tenants', T, 'feedback'), { userId: 'outro', mensagem: 'oi' }));
    await assertFails(addDoc(collection(como('intruso'), 'tenants', T, 'feedback'), { userId: 'intruso', mensagem: 'oi' }));
    await assertFails(getDocs(collection(como('u-gestor'), 'tenants', T, 'feedback')));
    await assertSucceeds(getDocs(collection(como('u-rh'), 'tenants', T, 'feedback')));
  });
});
