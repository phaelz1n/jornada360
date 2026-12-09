import type { Pendencia } from '../../domain/Pendencia';
import { StatusPendenciaBadge } from '../ui/Badges';

/* Revisão só aparece depois de resolvida. "Resolvido" nunca vira "Aprovado" sozinho: aprovar ou
 * reprovar é sempre uma decisão humana separada e explícita. */
export function RevisaoPendencia({
  pendencia,
  observacao,
  aoMudarObservacao,
  aoAprovar,
  aoReprovar,
  aoReabrir,
  podeRevisar,
  podeTratar,
  ocupado,
}: {
  pendencia: Pendencia;
  observacao: string;
  aoMudarObservacao: (v: string) => void;
  aoAprovar: () => void;
  aoReprovar: () => void;
  aoReabrir: () => void;
  podeRevisar: boolean;
  podeTratar: boolean;
  ocupado: boolean;
}) {
  if (pendencia.status === 'justificado') {
    return (
      <section className="drawer-secao drawer-secao--revisao" aria-labelledby="rev-titulo">
        <h3 id="rev-titulo" className="drawer-secao__titulo">Revisão — aprovar ou reprovar a resolução</h3>
        <label className="sr-only" htmlFor="rev-obs">Observação da revisão</label>
        <textarea
          id="rev-obs"
          className="input campo-cheio campo-texto"
          placeholder="Observação da revisão (opcional)"
          value={observacao}
          onChange={(e) => aoMudarObservacao(e.target.value)}
        />
        <div className="inline">
          <button className="btn btn-primary" onClick={aoAprovar} disabled={!podeRevisar || ocupado}>Aprovar</button>
          <button className="btn btn-danger" onClick={aoReprovar} disabled={!podeRevisar || ocupado}>Reprovar</button>
        </div>
      </section>
    );
  }

  if (pendencia.status === 'aprovado' || pendencia.status === 'reprovado') {
    return (
      <section className="drawer-secao drawer-secao--revisao" aria-labelledby="rev-titulo">
        <h3 id="rev-titulo" className="drawer-secao__titulo">Revisão registrada</h3>
        <p className="texto-corpo">
          <StatusPendenciaBadge status={pendencia.status} /> por {pendencia.revisadoPor || '—'}
          {pendencia.revisadoEm ? ` em ${new Date(pendencia.revisadoEm).toLocaleString('pt-BR')}` : ''}
        </p>
        {pendencia.observacaoRevisao && <p className="text-faint texto-sm">{pendencia.observacaoRevisao}</p>}
        {pendencia.status === 'reprovado' && (
          <div>
            <button className="btn btn-sm" onClick={aoReabrir} disabled={!podeTratar}>
              Reabrir para novo tratamento
            </button>
          </div>
        )}
      </section>
    );
  }

  return null;
}
