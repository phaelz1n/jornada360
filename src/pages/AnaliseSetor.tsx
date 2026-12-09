/* Análise por Setor — lê os agregados prontos do analyticsService (mesma regra de rateio que o
 * Dashboard Executivo usa no ranking de setores) e exibe o status unificado em cada caso. */
import { Fragment, useMemo, useState } from 'react';
import { RefreshCw, ChevronDown, ChevronRight } from 'lucide-react';
import { useHEEngineData } from '../engine/useHEEngineData';
import { calcularPorSetor } from '../services/analyticsService';
import { statusDoCaso } from '../services/pendingClassificationService';
import { minToStrSigned } from '../engine/heEngineCore';
import { StatusPendenciaBadge } from '../components/ui/Badges';
import { AmbienteSemDados } from '../components/ui/Indicadores';

export default function AnaliseSetor() {
  const { dias, refresh } = useHEEngineData();
  const [aberto, setAberto] = useState<string | null>(null);

  const setores = useMemo(() => calcularPorSetor(dias), [dias]);
  const totalHE = setores.reduce((s, x) => s + x.heTotalMin, 0);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Análise por Setor</h1>
          <p className="page-subtitle">Hora extra agrupada por setor responsável — abra um setor para ver os casos que o compõem</p>
        </div>
        <button className="btn" onClick={refresh}>
          <RefreshCw size={14} aria-hidden />
          Atualizar
        </button>
      </div>

      {dias.length === 0 ? (
        <div className="card card-pad">
          <AmbienteSemDados />
        </div>
      ) : (
        <div className="card card-pad">
          <div className="table-wrap">
            <table className="data-table data-table--cartoes">
              <thead>
                <tr>
                  <th><span className="sr-only">Abrir</span></th>
                  <th>Setor</th>
                  <th>HE1 total</th>
                  <th>Casos</th>
                  <th>Divergências</th>
                  <th>% do total</th>
                </tr>
              </thead>
              <tbody>
                {setores.map((s) => {
                  const pct = totalHE ? Math.round((s.heTotalMin / totalHE) * 100) : 0;
                  const isOpen = aberto === s.setor;
                  return (
                    <Fragment key={s.setor}>
                      <tr className="linha-clicavel" onClick={() => setAberto(isOpen ? null : s.setor)}>
                        <td data-label="">
                          <button
                            type="button"
                            className="btn-expandir"
                            aria-expanded={isOpen}
                            aria-label={`${isOpen ? 'Recolher' : 'Ver casos de'} ${s.setor}`}
                            onClick={(e) => { e.stopPropagation(); setAberto(isOpen ? null : s.setor); }}
                          >
                            {isOpen ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
                          </button>
                        </td>
                        <td className="cell-strong" data-label="Setor">
                          {s.setor}
                          {s.sintetico && (
                            <span
                              className="text-faint nota-setor"
                              title="Não é um setor da empresa: agrupa a parcela de hora extra que ficou dentro do padrão configurado."
                            >
                              (rotina normal)
                            </span>
                          )}
                        </td>
                        <td className="mono" data-label="HE1 total">{minToStrSigned(s.heTotalMin)}</td>
                        <td data-label="Casos">{s.casos}</td>
                        <td data-label="Divergências">
                          {s.divergencias > 0 ? (
                            <span className="badge badge-orange">{s.divergencias}</span>
                          ) : (
                            <span className="text-faint">—</span>
                          )}
                        </td>
                        <td data-label="% do total">
                          <div className="setor-linha">
                            <div className="progress-track">
                              <div className="progress-fill" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="mono">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="linha-detalhe">
                          <td className="oculto-celular"></td>
                          <td colSpan={5} className="td-sem-padding">
                            <div className="sub-tabela-wrap">
                              <table className="data-table sub-tabela">
                                <thead>
                                  <tr>
                                    <th>Colaborador</th>
                                    <th>Data</th>
                                    <th>Contribuição</th>
                                    <th>Situação</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {s.registros
                                    .slice()
                                    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
                                    .map((r, i) => (
                                      <tr key={i}>
                                        <td>{r.item.motorista}</td>
                                        <td className="mono">{r.dateLabel}</td>
                                        <td className="mono">{minToStrSigned(r.item._heMin)}</td>
                                        <td>
                                          <StatusPendenciaBadge status={statusDoCaso(r.item)} />
                                        </td>
                                      </tr>
                                    ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
