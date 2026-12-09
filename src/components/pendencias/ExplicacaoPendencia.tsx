import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { explicarPendencia } from '../../services/pendingExplanationService';

type Explicacao = ReturnType<typeof explicarPendencia>;

/* "Por que isso apareceu?" — narra o que o sistema já decidiu, sem recalcular nada. */
export function ExplicacaoPendencia({ explicacao }: { explicacao: Explicacao }) {
  const [aberta, setAberta] = useState(false);
  return (
    <div className="explicacao">
      <button type="button" className="explicacao__toggle" aria-expanded={aberta} onClick={() => setAberta((v) => !v)}>
        {aberta ? <ChevronDown size={15} aria-hidden /> : <ChevronRight size={15} aria-hidden />}
        Por que isso apareceu?
      </button>

      {aberta && (
        <div className="explicacao__corpo">
          <div>
            <div className="kpi-label campo-rotulo">Motivo</div>
            <p className="texto-corpo">{explicacao.motivo}</p>
          </div>

          {explicacao.notaPrazo && (
            <div>
              <div className="kpi-label campo-rotulo">Prazo</div>
              <p className="texto-corpo cor-perigo">{explicacao.notaPrazo}</p>
            </div>
          )}

          {explicacao.regraAplicada && (
            <div>
              <div className="kpi-label campo-rotulo">Regra aplicada</div>
              <p className="texto-corpo">{explicacao.regraAplicada}</p>
            </div>
          )}

          <div>
            <div className="kpi-label campo-rotulo">Resultado</div>
            <p className="texto-corpo">{explicacao.resultado}</p>
          </div>

          <div>
            <div className="kpi-label campo-rotulo">Dados considerados</div>
            <dl className="sem-margem">
              {explicacao.dadosConsiderados.map((d) => (
                <div className="definition-row" key={d.label}>
                  <dt>{d.label}</dt>
                  <dd className={d.valor ? 'mono' : 'text-faint'}>{d.valor ?? 'Não disponível'}</dd>
                </div>
              ))}
            </dl>
          </div>

          {explicacao.evidencias.length > 0 && (
            <div>
              <div className="kpi-label campo-rotulo">Evidências</div>
              <ul className="explicacao__lista">
                {explicacao.evidencias.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="text-faint texto-xs">Origem: {explicacao.origem}</div>
        </div>
      )}
    </div>
  );
}
