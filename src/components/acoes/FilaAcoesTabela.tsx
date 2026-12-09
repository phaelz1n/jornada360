import { ArrowUpRight } from 'lucide-react';
import type { HEDiaComputed, HEItemComputed } from '../../engine/useHEEngineData';
import { dkToLabel } from '../../engine/heEngineCore';
import { acaoNecessaria, situacaoRevisao } from '../../services/pendenciaService';
import { recomendarPrioridade } from '../../services/priorizacaoService';
import { calcularEstadoSla } from '../../services/slaService';
import { PRIORIDADE_LABEL, type Pendencia, type Prioridade } from '../../domain/Pendencia';
import { EstadoSlaBadge, StatusPendenciaBadge } from '../ui/Badges';

const PRIORIDADES: Prioridade[] = ['critica', 'alta', 'media', 'baixa'];

/* Tabela da fila (usada para abertas e resolvidas, por isso o mesmo cabeçalho). Abaixo de 640px
 * cada caso vira um cartão. */
export function FilaAcoesTabela({
  pendencias,
  nomePorId,
  itemPorId,
  dias,
  usuarios,
  recurrenceLimit,
  alertaAntecedenciaDias,
  aoMudarPrioridade,
  aoAbrir,
  esmaecida = false,
}: {
  pendencias: Pendencia[];
  nomePorId: Map<string, string>;
  itemPorId: Map<string, HEItemComputed>;
  dias: HEDiaComputed[];
  usuarios: { id: string; nome: string }[];
  recurrenceLimit: number;
  alertaAntecedenciaDias: number;
  aoMudarPrioridade: (p: Pendencia, prioridade: Prioridade) => void;
  aoAbrir: (p: Pendencia) => void;
  esmaecida?: boolean;
}) {
  return (
    <div className={esmaecida ? 'table-wrap fila-opaca' : 'table-wrap'}>
      <table className="data-table data-table--cartoes">
        <thead>
          <tr>
            <th>Prioridade</th>
            <th>Situação</th>
            <th>Prazo</th>
            <th>Data</th>
            <th>Colaborador</th>
            <th>Responsável</th>
            <th>Motivo</th>
            <th>O que fazer</th>
            <th><span className="sr-only">Abrir</span></th>
          </tr>
        </thead>
        <tbody>
          {pendencias.map((p) => {
            const nome = nomePorId.get(p.id);
            const item = itemPorId.get(p.id);
            const recomendacao = item ? recomendarPrioridade(p, item, dias, recurrenceLimit) : null;
            const responsavel = usuarios.find((u) => u.id === p.responsavelId)?.nome;
            const estadoSla = calcularEstadoSla(p, alertaAntecedenciaDias);
            return (
              <tr key={p.id}>
                <td data-label="Prioridade">
                  <select
                    className="select select--prioridade"
                    aria-label={`Prioridade de ${nome ?? 'caso'}`}
                    value={p.prioridade}
                    onChange={(e) => aoMudarPrioridade(p, e.target.value as Prioridade)}
                  >
                    {PRIORIDADES.map((pr) => (
                      <option key={pr} value={pr}>{PRIORIDADE_LABEL[pr]}</option>
                    ))}
                  </select>
                  {recomendacao && recomendacao.prioridade !== p.prioridade && (
                    <div className="text-faint nota-celula" title={recomendacao.motivo}>
                      Sistema sugere: {PRIORIDADE_LABEL[recomendacao.prioridade]}
                    </div>
                  )}
                </td>
                <td data-label="Situação">
                  <StatusPendenciaBadge status={p.status} />
                  <div className="text-faint nota-celula">{situacaoRevisao(p)}</div>
                </td>
                <td data-label="Prazo">
                  <EstadoSlaBadge estado={estadoSla} />
                  {p.prazo && <div className="text-faint mono nota-celula">{dkToLabel(p.prazo)}</div>}
                </td>
                <td className="mono" data-label="Data">{dkToLabel(p.data)}</td>
                <td data-label="Colaborador">{nome ?? <span className="text-faint">Não identificado</span>}</td>
                <td className="cell-muted" data-label="Responsável">{responsavel ?? <span className="text-faint">Não atribuído</span>}</td>
                <td className="cell-muted celula-larga" data-label="Motivo">
                  <div>{p.categoria}</div>
                  {p.descricao && <div className="text-faint nota-celula nota-celula--texto">{p.descricao}</div>}
                </td>
                <td className="cell-muted celula-larga celula-acao-texto" data-label="O que fazer">{acaoNecessaria(p)}</td>
                <td data-label="" data-acao>
                  <button className="btn btn-sm" onClick={() => aoAbrir(p)}>
                    Abrir <ArrowUpRight size={13} aria-hidden />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
