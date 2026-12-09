/* Motor de HE — funções puras que decidem o que vira pendência. Antes deste arquivo, src/engine/
 * não tinha nenhum teste. Foco: a fronteira da tolerância, o ciclo 28→27 e entradas inválidas. */
import { describe, it, expect } from 'vitest';
import {
  cicloKeyFor,
  cicloLabel,
  heEfetivo,
  minToStr,
  minToStrSigned,
  normName,
  reclassificar,
  type HEItemRaw,
} from './heEngineCore';

function item(over: Partial<HEItemRaw> = {}): HEItemRaw {
  return {
    motorista: 'Fulano',
    he1min: 90,
    he1str: '01:30',
    status: 'forte',
    rastreioStatus: 'forte',
    detalhe: '',
    confirmadas: '',
    batidas: '',
    contexto: '',
    padraoStatus: 'dentro',
    padraoMin: 60,
    excedenteMin: 30,
    padraoDebug: '',
    padraoHorarios: [],
    setorAtual: 'Operação',
    causaAtual: null,
    causaFonte: null,
    interjornada: '',
    diaAjustado: 0,
    ...over,
  } as HEItemRaw;
}

describe('reclassificar — fronteira da tolerância', () => {
  it('excedente exatamente igual à tolerância é DENTRO (regra é "maior que")', () => {
    expect(reclassificar(item({ padraoMin: 60 }), 70, 10).padraoStatus).toBe('dentro');
  });

  it('um minuto acima da tolerância é ACIMA', () => {
    const r = reclassificar(item({ padraoMin: 60 }), 71, 10);
    expect(r.padraoStatus).toBe('acima');
    expect(r.excedenteMin).toBe(11);
  });

  it('dentro do padrão vira status ok', () => {
    expect(reclassificar(item({ padraoMin: 60 }), 60, 10).status).toBe('ok');
  });

  it('sem horário padrão cadastrado mantém a classificação original', () => {
    const it0 = item({ padraoMin: null, padraoStatus: 'sem_cadastro' as never, excedenteMin: 0 });
    expect(reclassificar(it0, 500, 10).padraoStatus).toBe('sem_cadastro');
  });

  it('HE inválido (NaN) NÃO vira "dentro" em silêncio: mantém a classificação original', () => {
    const it0 = item({ padraoStatus: 'acima', excedenteMin: 45, status: 'divergencia' as never });
    const r = reclassificar(it0, Number.NaN, 10);
    expect(r).toEqual({ status: 'divergencia', padraoStatus: 'acima', excedenteMin: 45 });
  });

  it('tolerância inválida também não esconde o caso', () => {
    const it0 = item({ padraoStatus: 'acima', excedenteMin: 45 });
    expect(reclassificar(it0, 200, Number.NaN).padraoStatus).toBe('acima');
  });
});

describe('heEfetivo — correção manual', () => {
  it('usa a correção válida, inclusive zero', () => {
    expect(heEfetivo(item({ he1min: 90 }), { heCorrigida: 30 })).toBe(30);
    expect(heEfetivo(item({ he1min: 90 }), { heCorrigida: 0 })).toBe(0);
  });

  it('sem correção, usa o HE original', () => {
    expect(heEfetivo(item({ he1min: 90 }), undefined)).toBe(90);
    expect(heEfetivo(item({ he1min: 90 }), {})).toBe(90);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -15])('correção inválida (%s) cai no HE original', (ruim) => {
    expect(heEfetivo(item({ he1min: 90 }), { heCorrigida: ruim })).toBe(90);
  });
});

describe('minToStr', () => {
  it('formata horas e minutos', () => {
    expect(minToStr(0)).toBe('00:00');
    expect(minToStr(90)).toBe('01:30');
    expect(minToStr(125)).toBe('02:05');
    expect(minToStr(6000)).toBe('100:00');
  });

  it('arredonda minuto fracionário em vez de gerar "01:30.5"', () => {
    expect(minToStr(90.4)).toBe('01:30');
    expect(minToStr(90.6)).toBe('01:31');
  });

  it('não gera "NaN:NaN"', () => {
    expect(minToStr(Number.NaN)).toBe('--:--');
    expect(minToStr(Number.POSITIVE_INFINITY)).toBe('--:--');
  });

  it('negativo mantém o sinal', () => {
    expect(minToStr(-90)).toBe('-01:30');
    expect(minToStrSigned(-90)).toBe('-01:30');
    expect(minToStrSigned(90)).toBe('01:30');
  });
});

describe('ciclo de fechamento 28 → 27', () => {
  it('dia 28 abre o ciclo do mês corrente; dia 27 fecha o do mês anterior', () => {
    expect(cicloKeyFor('2026-08-28')).toBe('2026-08-28');
    expect(cicloKeyFor('2026-08-27')).toBe('2026-07-28');
    expect(cicloKeyFor('2026-08-31')).toBe('2026-08-28');
    expect(cicloKeyFor('2026-08-01')).toBe('2026-07-28');
  });

  it('vira o ano em janeiro e dezembro', () => {
    expect(cicloKeyFor('2026-01-10')).toBe('2025-12-28');
    expect(cicloKeyFor('2026-01-28')).toBe('2026-01-28');
    expect(cicloKeyFor('2026-12-28')).toBe('2026-12-28');
    expect(cicloKeyFor('2026-12-27')).toBe('2026-11-28');
  });

  it('o rótulo atravessa dezembro → janeiro', () => {
    expect(cicloLabel('2026-12-28')).toBe('28/12 a 27/01/2027');
    expect(cicloLabel('2026-07-28')).toBe('28/07 a 27/08/2026');
  });
});

describe('normName', () => {
  it('ignora acentos, caixa e espaços repetidos', () => {
    expect(normName('  joão   DA  silva ')).toBe('JOAO DA SILVA');
    expect(normName(null)).toBe('');
    expect(normName(undefined)).toBe('');
  });
});
