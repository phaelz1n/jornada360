import { dkToLabel } from '../../engine/heEngineCore';
import { statusDoCaso, type CasoPendente } from '../../services/pendingClassificationService';
import { idDaPendencia } from '../../services/pendenciaService';
import type { Pendencia } from '../../domain/Pendencia';
import { ItemStatusBadge, PadraoStatusBadge, PrioridadeBadge, StatusPendenciaBadge } from '../ui/Badges';
import { initials } from '../../utils/text';

/* Lista de casos. Acima de 640px é tabela; abaixo vira uma pilha de cartões (CSS, via data-label). */
export function PendenciasTabela({
  casos,
  workspaceId,
  pendenciaPorId,
  aoAbrir,
}: {
  casos: CasoPendente[];
  workspaceId: string;
  pendenciaPorId: Map<string, Pendencia>;
  aoAbrir: (caso: CasoPendente) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="data-table data-table--cartoes">
        <thead>
          <tr>
            <th>Colaborador</th>
            <th>Data</th>
            <th>HE.1</th>
            <th>Status</th>
            <th>Prioridade</th>
            <th>Padrão</th>
            <th>Confirmação</th>
            <th>Setor</th>
            <th>
              <span className="sr-only">Ação</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {casos.map(({ dia, item }) => {
            const pend = pendenciaPorId.get(idDaPendencia(workspaceId, dia.dateKey, item));
            return (
              <tr key={dia.dateKey + '_' + item._key}>
                <td data-label="Colaborador">
                  <div className="name-cell">
                    <span className="avatar">{initials(item.motorista)}</span>
                    <div className="meta">
                      <span className="cell-strong">{item.motorista}{item._done ? ' ✓' : ''}</span>
                    </div>
                  </div>
                </td>
                <td className="mono" data-label="Data">{dkToLabel(dia.dateKey)}</td>
                <td className="mono" data-label="HE.1">
                  {item._heStr}
                  {item._corrigido && <span className="text-faint"> (orig. {item.he1str})</span>}
                </td>
                <td data-label="Status">
                  {/* Prefere o status PERSISTIDO na entidade: só ele reflete aprovado/reprovado
                      (Etapa 8) — statusDoCaso() nunca retorna esses dois, é só o cálculo ao vivo. */}
                  <StatusPendenciaBadge status={pend ? pend.status : statusDoCaso(item)} />
                </td>
                <td data-label="Prioridade">{pend ? <PrioridadeBadge prioridade={pend.prioridade} /> : '—'}</td>
                <td data-label="Padrão">
                  <PadraoStatusBadge status={item._padraoStatus} excedenteMin={item._excedenteMin} />
                </td>
                <td data-label="Confirmação">
                  <ItemStatusBadge status={item._status} />
                </td>
                <td className="cell-muted" data-label="Setor">{item._setor}</td>
                <td data-label="" data-acao>
                  <button className="btn btn-sm" onClick={() => aoAbrir({ dia, item })}>
                    Ver detalhes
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
