import { dkToLabel, minToStrSigned } from '../../engine/heEngineCore';
import { statusDoCaso, type CasoPendente } from '../../services/pendingClassificationService';
import type { calcularHoraExtra } from '../../services/overtimeService';
import type { explicarPendencia } from '../../services/pendingExplanationService';
import type { recomendarPrioridade } from '../../services/priorizacaoService';
import type { calcularEstadoSla } from '../../services/slaService';
import { PRIORIDADE_LABEL, type Pendencia, type Prioridade } from '../../domain/Pendencia';
import { EstadoSlaBadge, ItemStatusBadge, PadraoStatusBadge, PrioridadeBadge, StatusPendenciaBadge } from '../ui/Badges';
import { Drawer } from '../ui/Drawer';
import { ExplicacaoPendencia } from './ExplicacaoPendencia';
import { RevisaoPendencia } from './RevisaoPendencia';

const PRIORIDADES: Prioridade[] = ['baixa', 'media', 'alta', 'critica'];

export interface RascunhoPendencia {
  setor: string;
  causa: string;
  justificativa: string;
}

/* Painel de tratamento de um caso: o que aconteceu, quem cuida, como resolver e a revisão.
 * É só apresentação — toda gravação e auditoria continuam em RealPendenciasSection. */
export function PendenciaDrawer({
  caso,
  pendencia,
  explicacao,
  estadoSla,
  recomendacao,
  heCalculada,
  usuarios,
  prazoPadraoDias,
  setorOpts,
  causaOpts,
  rascunho,
  aoMudarRascunho,
  observacaoRevisao,
  aoMudarObservacao,
  sujo,
  podeTratar,
  podeRevisar,
  ocupado,
  aoFechar,
  aoMudarResponsavel,
  aoMudarPrazo,
  aoSugerirPrazo,
  aoMudarPrioridade,
  aoMarcarResolvido,
  aoSalvar,
  aoAprovar,
  aoReprovar,
  aoReabrir,
}: {
  caso: CasoPendente;
  pendencia: Pendencia | null;
  explicacao: ReturnType<typeof explicarPendencia> | null;
  estadoSla: ReturnType<typeof calcularEstadoSla> | null;
  recomendacao: ReturnType<typeof recomendarPrioridade> | null;
  heCalculada: ReturnType<typeof calcularHoraExtra> | null;
  usuarios: { id: string; nome: string }[];
  prazoPadraoDias: number;
  setorOpts: string[];
  causaOpts: string[];
  rascunho: RascunhoPendencia;
  aoMudarRascunho: (parcial: Partial<RascunhoPendencia>) => void;
  observacaoRevisao: string;
  aoMudarObservacao: (v: string) => void;
  sujo: boolean;
  podeTratar: boolean;
  podeRevisar: boolean;
  ocupado: boolean;
  aoFechar: () => void;
  aoMudarResponsavel: (id: string) => void;
  aoMudarPrazo: (prazo: string) => void;
  aoSugerirPrazo: () => void;
  aoMudarPrioridade: (p: Prioridade, origem?: 'manual' | 'recomendacao') => void;
  aoMarcarResolvido: () => void;
  aoSalvar: () => void;
  aoAprovar: () => void;
  aoReprovar: () => void;
  aoReabrir: () => void;
}) {
  const { item, dia } = caso;
  return (
    <Drawer
      title={item.motorista}
      subtitle={`${dkToLabel(dia.dateKey)} · HE.1 ${item._heStr}`}
      onClose={aoFechar}
      sujo={sujo}
      footer={
        <>
          <button className="btn btn-primary" onClick={aoMarcarResolvido} disabled={item._done || !podeTratar || ocupado}>
            {item._done ? 'Já resolvido' : 'Marcar como resolvido'}
          </button>
          <button className="btn btn-primary" onClick={aoSalvar} disabled={!podeTratar || ocupado}>
            Salvar justificativa
          </button>
        </>
      }
    >
      <section className="drawer-secao" aria-labelledby="pd-o-que">
        <h3 id="pd-o-que" className="drawer-secao__titulo">O que aconteceu</h3>
        <dl className="sem-margem">
          <div className="definition-row">
            <dt>Status</dt>
            <dd><StatusPendenciaBadge status={pendencia ? pendencia.status : statusDoCaso(item)} /></dd>
          </div>
          <div className="definition-row">
            <dt>Padrão</dt>
            <dd><PadraoStatusBadge status={item._padraoStatus} excedenteMin={item._excedenteMin} /></dd>
          </div>
          <div className="definition-row">
            <dt>Confirmação</dt>
            <dd><ItemStatusBadge status={item._status} /> <span className="text-faint">({item.confirmadas} batidas)</span></dd>
          </div>
          {heCalculada && (
            <>
              <div className="definition-row">
                <dt>HE programada</dt>
                <dd className="mono">{minToStrSigned(heCalculada.heProgramadaMin)}</dd>
              </div>
              <div className="definition-row">
                <dt>HE realizada</dt>
                <dd className="mono">{minToStrSigned(heCalculada.heRealizadaMin)}</dd>
              </div>
              <div className="definition-row">
                <dt>HE excedente</dt>
                <dd className="mono">{minToStrSigned(heCalculada.heExcedenteMin)}</dd>
              </div>
            </>
          )}
        </dl>
        {item.batidas && (
          <div>
            <div className="kpi-label campo-rotulo">Batidas do dia</div>
            <p className="mono-bloco">{item.batidas}</p>
          </div>
        )}
        {item.detalhe && (
          <div>
            <div className="kpi-label campo-rotulo">Detalhe</div>
            <p className="texto-corpo">{item.detalhe}</p>
          </div>
        )}
        {explicacao && <ExplicacaoPendencia explicacao={explicacao} />}
      </section>

      <section className="drawer-secao" aria-labelledby="pd-quem">
        <h3 id="pd-quem" className="drawer-secao__titulo">Quem cuida e até quando</h3>
        <dl className="sem-margem">
          <div className="definition-row">
            <dt><label htmlFor="pd-resp">Responsável</label></dt>
            <dd>
              <select id="pd-resp" className="select" value={pendencia?.responsavelId ?? ''} onChange={(e) => aoMudarResponsavel(e.target.value)}>
                <option value="">Sem responsável atribuído</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>{u.nome}</option>
                ))}
              </select>
            </dd>
          </div>
          <div className="definition-row">
            <dt><label htmlFor="pd-prazo">Prazo</label></dt>
            <dd>
              <div className="inline">
                <input id="pd-prazo" type="date" className="input" value={pendencia?.prazo ?? ''} onChange={(e) => aoMudarPrazo(e.target.value)} />
                {!pendencia?.prazo && (
                  <button className="btn btn-sm" onClick={aoSugerirPrazo}>
                    Sugerir prazo padrão ({prazoPadraoDias}d)
                  </button>
                )}
                {estadoSla && <EstadoSlaBadge estado={estadoSla} />}
              </div>
            </dd>
          </div>
          <div className="definition-row">
            <dt><label htmlFor="pd-prio">Prioridade</label></dt>
            <dd>
              <select id="pd-prio" className="select" value={pendencia?.prioridade ?? 'media'} onChange={(e) => aoMudarPrioridade(e.target.value as Prioridade)}>
                {PRIORIDADES.map((p) => (
                  <option key={p} value={p}>{PRIORIDADE_LABEL[p]}</option>
                ))}
              </select>
            </dd>
          </div>
          {recomendacao && (
            <div className="definition-row">
              <dt>Sugestão do sistema</dt>
              <dd>
                <div className="inline">
                  <PrioridadeBadge prioridade={recomendacao.prioridade} />
                  {recomendacao.prioridade === pendencia?.prioridade ? (
                    <span className="text-faint texto-xs">já é a prioridade atual</span>
                  ) : (
                    <button className="btn btn-sm" onClick={() => aoMudarPrioridade(recomendacao.prioridade, 'recomendacao')}>
                      Aplicar
                    </button>
                  )}
                </div>
                <p className="texto-corpo texto-xs text-muted mt-2">{recomendacao.motivo}</p>
              </dd>
            </div>
          )}
        </dl>
      </section>

      <section className="drawer-secao" aria-labelledby="pd-resolver">
        <h3 id="pd-resolver" className="drawer-secao__titulo">Como resolver</h3>
        <div className="setor-grid">
          <div>
            <label className="kpi-label campo-rotulo" htmlFor="pd-setor">Setor responsável</label>
            <select id="pd-setor" className="select campo-cheio" value={rascunho.setor} onChange={(e) => aoMudarRascunho({ setor: e.target.value })}>
              <option value="">Escolha o setor…</option>
              {setorOpts.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="kpi-label campo-rotulo" htmlFor="pd-causa">Causa provável</label>
            <select id="pd-causa" className="select campo-cheio" value={rascunho.causa} onChange={(e) => aoMudarRascunho({ causa: e.target.value })}>
              <option value="">Escolha a causa…</option>
              {causaOpts.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="kpi-label campo-rotulo" htmlFor="pd-just">Justificativa</label>
          <textarea
            id="pd-just"
            className="input campo-cheio campo-texto"
            value={rascunho.justificativa}
            onChange={(e) => aoMudarRascunho({ justificativa: e.target.value })}
          />
        </div>
      </section>

      {pendencia && (
        <RevisaoPendencia
          pendencia={pendencia}
          observacao={observacaoRevisao}
          aoMudarObservacao={aoMudarObservacao}
          aoAprovar={aoAprovar}
          aoReprovar={aoReprovar}
          aoReabrir={aoReabrir}
          podeRevisar={podeRevisar}
          podeTratar={podeTratar}
          ocupado={ocupado}
        />
      )}
    </Drawer>
  );
}
