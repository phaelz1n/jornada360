/* Regressão: prazos são datas LOCAIS. Em UTC-3, às 22h do dia 12 o instante já é dia 13 em UTC;
 * o sistema usava a data UTC e declarava vencida uma pendência com prazo no próprio dia 12.
 * O fuso é fixado ANTES de qualquer Date ser criada neste arquivo. */
process.env.TZ = 'America/Sao_Paulo';

import { describe, it, expect } from 'vitest';
import { calcularEstadoSla, diasDeAtraso } from './slaService';
import { sugerirPrazo } from './pendenciaService';
import { dataLocalStr } from '../utils/dataLocal';
import { pendencia } from '../testing/fixtures';

// 2026-08-13T01:00:00Z == 22:00 de 12/08 em São Paulo (UTC-3)
const NOITE_DO_DIA_12 = new Date('2026-08-13T01:00:00.000Z');

describe('fuso horário (America/Sao_Paulo)', () => {
  it('o ambiente de teste está mesmo em UTC-3', () => {
    expect(new Date('2026-08-12T12:00:00Z').getTimezoneOffset()).toBe(180);
  });

  it('dataLocalStr devolve o dia do calendário local, não o UTC', () => {
    expect(dataLocalStr(NOITE_DO_DIA_12)).toBe('2026-08-12');
  });

  it('pendência com prazo no dia 12 NÃO está vencida às 22h do dia 12', () => {
    const p = pendencia({ prazo: '2026-08-12' });
    expect(calcularEstadoSla(p, 1, NOITE_DO_DIA_12)).toBe('proximo_vencimento');
  });

  it('vence só no dia seguinte, no calendário local', () => {
    const p = pendencia({ prazo: '2026-08-12' });
    expect(calcularEstadoSla(p, 1, new Date('2026-08-13T04:00:00.000Z'))).toBe('vencido'); // 01h do dia 13 local
  });

  it('a janela de antecedência não adianta um dia à noite', () => {
    const p = pendencia({ prazo: '2026-08-14' });
    expect(calcularEstadoSla(p, 1, NOITE_DO_DIA_12)).toBe('dentro_prazo');
  });

  it('resolver às 22h do dia do prazo conta como dentro do prazo', () => {
    const p = pendencia({ prazo: '2026-08-12', status: 'justificado', resolvidaEm: '2026-08-13T01:00:00.000Z' });
    expect(calcularEstadoSla(p, 1, new Date('2026-08-20T12:00:00Z'))).toBe('resolvida_dentro_prazo');
  });

  it('resolver depois da meia-noite local conta como fora do prazo', () => {
    const p = pendencia({ prazo: '2026-08-12', status: 'justificado', resolvidaEm: '2026-08-13T04:00:00.000Z' });
    expect(calcularEstadoSla(p, 1, new Date('2026-08-20T12:00:00Z'))).toBe('resolvida_fora_prazo');
  });

  it('dias de atraso são contados no calendário local', () => {
    expect(diasDeAtraso('2026-08-10', NOITE_DO_DIA_12)).toBe(2);
  });

  it('o prazo sugerido não sai um dia errado para pendências criadas à noite', () => {
    // criada às 22h do dia 12 local (já 13 em UTC), prazo padrão de 2 dias => 14
    const p = pendencia({ criadaEm: '2026-08-13T01:00:00.000Z' });
    expect(sugerirPrazo(p, 2)).toBe('2026-08-14');
  });
});
