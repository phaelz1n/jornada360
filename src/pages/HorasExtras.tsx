import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useHEEngineData } from '../engine/useHEEngineData';
import { resumoPorColaborador, type MotoristaAgregado } from '../services/overtimeService';
import { minToStrSigned } from '../engine/heEngineCore';
import { usePagination } from '../hooks/usePagination';
import { Pagination } from '../components/ui/Pagination';
import { AmbienteSemDados } from '../components/ui/Indicadores';
import { CampoBusca } from '../components/ui/CampoBusca';
import { ThOrdenavel } from '../components/ui/ThOrdenavel';
import { initials } from '../utils/text';

type SortKey = 'heTotalMin' | 'excedenteTotalMin' | 'diasAcimaPadrao';

const COLUNAS_ORDEM: { key: SortKey; label: string }[] = [
  { key: 'heTotalMin', label: 'HE1 total' },
  { key: 'excedenteTotalMin', label: 'Excedente' },
  { key: 'diasAcimaPadrao', label: 'Dias acima do padrão' },
];

export default function HorasExtras() {
  const { dias, refresh } = useHEEngineData();
  const [busca, setBusca] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('excedenteTotalMin');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const agregados = useMemo(() => resumoPorColaborador(dias), [dias]);

  const totais = agregados.reduce(
    (acc, m) => ({
      heTotalMin: acc.heTotalMin + m.heTotalMin,
      excedenteTotalMin: acc.excedenteTotalMin + m.excedenteTotalMin,
    }),
    { heTotalMin: 0, excedenteTotalMin: 0 },
  );

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const base = termo ? agregados.filter((m) => m.motorista.toLowerCase().includes(termo)) : agregados;
    return [...base].sort((a, b) => (sortDir === 'desc' ? b[sortKey] - a[sortKey] : a[sortKey] - b[sortKey]));
  }, [agregados, busca, sortKey, sortDir]);

  const { page, totalPages, pageItems, next, prev } = usePagination(filtrados, 14);

  function toggleSort(key: SortKey) {
    if (key === sortKey) setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Horas Extras — HE1</h1>
          <p className="page-subtitle">Acumulado por colaborador, somando todos os dias processados</p>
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
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">HE1 acumulado</div>
              <div className="kpi-value">{minToStrSigned(totais.heTotalMin)}</div>
              <div className="kpi-foot">soma de {dias.length} dia(s)</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Excedente acumulado</div>
              <div className="kpi-value">{minToStrSigned(totais.excedenteTotalMin)}</div>
              <div className="kpi-foot">acima do padrão cadastrado</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Colaboradores com excedente</div>
              <div className="kpi-value">{agregados.filter((m) => m.diasAcimaPadrao > 0).length}</div>
              <div className="kpi-foot">de {agregados.length} analisados</div>
            </div>
          </div>

          <div className="card card-pad">
            <div className="toolbar">
              <CampoBusca valor={busca} aoMudar={setBusca} />
              <div className="spacer" />
              <span className="text-faint texto-sm" role="status">
                {filtrados.length} colaborador(es)
              </span>
            </div>

            <div className="table-wrap">
              <div className="ordenar-celular">
              <label htmlFor="he-ordem">Ordenar por</label>
              <select id="he-ordem" className="select" value={sortKey} onChange={(e) => { setSortKey(e.target.value as SortKey); setSortDir('desc'); }}>
                {COLUNAS_ORDEM.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
            </div>
            <table className="data-table data-table--cartoes">
                <thead>
                  <tr>
                    <th>Colaborador</th>
                    <th>Setor</th>
                    {COLUNAS_ORDEM.map((c) => (
                      <ThOrdenavel key={c.key} ativa={sortKey === c.key} direcao={sortDir} aoOrdenar={() => toggleSort(c.key)}>
                        {c.label}
                      </ThOrdenavel>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((m: MotoristaAgregado) => (
                    <tr key={m.key}>
                      <td data-label="Colaborador">
                        <div className="name-cell">
                          <span className="avatar">{initials(m.motorista)}</span>
                          <span className="cell-strong">{m.motorista}</span>
                        </div>
                      </td>
                      <td className="cell-muted" data-label="Setor">{m.setorMaisComum}</td>
                      <td className="mono" data-label="HE1 total">{minToStrSigned(m.heTotalMin)}</td>
                      <td className="mono" data-label="Excedente">
                        <span className={`badge ${m.excedenteTotalMin > 120 ? 'badge-red' : m.excedenteTotalMin > 0 ? 'badge-orange' : 'badge-green'}`}>
                          {minToStrSigned(m.excedenteTotalMin)}
                        </span>
                      </td>
                      <td data-label="Dias acima do padrão">{m.diasAcimaPadrao} de {m.diasAnalisados}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} onPrev={prev} onNext={next} totalItems={filtrados.length} />
          </div>
        </>
      )}
    </>
  );
}
