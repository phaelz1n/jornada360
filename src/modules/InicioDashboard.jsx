import { useMemo, useState } from 'react';
import { competenciaAnterior, competenciaParaData } from '../relatorios/competencia.js';
import { consultarDia, consultarPeriodo } from '../relatorios/relatorio-query.js';
import { ExecutiveCards, ExecutiveEvents } from './ExecutiveCards.jsx';
import { AttentionPanel } from './AttentionPanel.jsx';
import { DashboardCharts } from './DashboardCharts.jsx';
import { buildDashboardAnalytics, groupPeopleBySector } from '../dados/dashboard-analytics.js';
import { normalizeDriverName } from '../processamento/processamento-model.js';

const fmt = min => `${Math.floor((min || 0) / 60)}h${String((min || 0) % 60).padStart(2, '0')}`;

export function InicioDashboard({ snapshots = [], eventos = [], motoristas = [], onGoToImport }) {
  const snapshotList = Array.isArray(snapshots) ? snapshots : Object.values(snapshots || {});
  const driverList = Array.isArray(motoristas) ? motoristas : Object.values(motoristas || {});
  const eventList = Array.isArray(eventos) ? eventos : Object.values(eventos || {});
  const snapshotsWithCadastro = useMemo(() => {
    const cadastro = new Map(driverList.map(driver => [normalizeDriverName(driver.nome), driver.setor || driver.categoria]).filter(([, setor]) => setor));
    return snapshotList.map(snapshot => ({ ...snapshot, items: (Array.isArray(snapshot.items) ? snapshot.items : Object.values(snapshot.items || {})).map(item => {
      const setor = cadastro.get(normalizeDriverName(item.motorista || item.nome));
      return setor ? { ...item, setorAtual: setor, setor } : item;
    }) }));
  }, [snapshotList, driverList]);
  const latest = snapshotsWithCadastro.at(-1);
  const [mode, setMode] = useState('periodo');
  const [selectedDate, setSelectedDate] = useState(latest?.dateKey || '');
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [selectedSector, setSelectedSector] = useState('');
  const [selectedBucket, setSelectedBucket] = useState('');
  const dates = useMemo(() => snapshotsWithCadastro.map(snapshot => snapshot.dateKey).filter(Boolean).sort(), [snapshotsWithCadastro]);
  const periods = useMemo(() => [...new Map(dates.map(date => { const period = competenciaParaData(date); return [period.chave, period]; })).values()], [dates]);
  const period = periods.find(item => item.chave === selectedPeriod) || (selectedDate ? competenciaParaData(selectedDate) : null);
  const cadastro = useMemo(() => driverList.reduce((result, driver) => {
    const key = normalizeDriverName(driver.nome);
    if (!key) return result;
    const current = result[key];
    const currentHasPattern = Array.isArray(current?.horarios) && current.horarios.length >= 2;
    const nextHasPattern = Array.isArray(driver?.horarios) && driver.horarios.length >= 2;
    if (!current || nextHasPattern || !currentHasPattern) result[key] = driver;
    return result;
  }, {}), [driverList]);
  const report = useMemo(() => mode === 'dia' ? consultarDia(snapshotsWithCadastro, selectedDate, {}, cadastro) : period ? consultarPeriodo(snapshotsWithCadastro, period, {}, cadastro) : { items: [], summary: {} }, [mode, snapshotsWithCadastro, selectedDate, period, cadastro]);
  const previous = useMemo(() => {
    if (!period) return null;
    return consultarPeriodo(snapshotsWithCadastro, competenciaAnterior(period), {}, cadastro);
  }, [snapshotsWithCadastro, period, cadastro]);
  const hasPrevious = (previous?.diasProcessados || 0) > 0;
  const delta = hasPrevious ? (report.summary.totalHEmin || 0) - (previous?.summary.totalHEmin || 0) : null;
  const visibleDates = mode === 'dia' ? new Set(selectedDate ? [selectedDate] : []) : new Set((report.items || []).map(item => item.dateKey));
  const faltas = useMemo(() => eventList.filter(event => visibleDates.has(event.dataKey) && ['Falta', 'Atestado', 'Horas faltantes'].includes(event.tipo)), [eventList, visibleDates]);
  const setores = Object.entries(report.summary.porSetorDetalhado || {}).sort((a, b) => b[1].totalHEmin - a[1].totalHEmin);
  const allRanking = [...(report.porMotorista || [])].sort((a, b) => (b.he1min + b.he2min + b.he3min) - (a.he1min + a.he2min + a.he3min));
  const ranking = allRanking.slice(0, 15);
  const maxSetor = Math.max(...setores.map(([, row]) => row.he1min), 1);
  const top20Min = allRanking.slice(0, 20).reduce((sum, row) => sum + row.he1min, 0);
  const top20Share = report.summary.he1min ? Math.round(top20Min / report.summary.he1min * 100) : 0;
  const semPadraoMin = report.summary.semPadraoMin || 0;
  const analytics = useMemo(() => buildDashboardAnalytics({ report, snapshots: snapshotsWithCadastro, motoristas: driverList }), [report, snapshotsWithCadastro, driverList]);
  const bucketDetails = useMemo(() => (report.items || []).filter(item => Number(item[selectedBucket]) > 0).map(item => ({ motorista: item.motorista || 'Sem motorista', dateKey: item.dateKey, minutos: Number(item[selectedBucket]) || 0 })).sort((a, b) => b.minutos - a.minutos || String(a.motorista).localeCompare(String(b.motorista))), [report.items, selectedBucket]);
  const peopleBySector = useMemo(() => groupPeopleBySector(report.items || []), [report.items]);
  const selectedSectorPeople = peopleBySector.get(selectedSector) || [];
  const periodText = mode === 'dia' ? `Dia selecionado: ${selectedDate ? selectedDate.split('-').reverse().join('/') : '—'}` : `Ciclo: ${period?.rotulo || '—'}`;
  const noData = snapshotList.length === 0;
  return <section className="dash" aria-labelledby="dash-title">
    <div className="dash-toolbar card">
      <div><h2 id="dash-title">Resumo da operação</h2><p className="num">{periodText}</p></div>
      <div className="dash-controls">
        <div className="segmented" role="group" aria-label="Tipo de período"><button type="button" aria-pressed={mode === 'periodo'} onClick={() => setMode('periodo')}>Por ciclo</button><button type="button" aria-pressed={mode === 'dia'} onClick={() => setMode('dia')}>Por dia</button></div>
        {mode === 'dia' ? <select aria-label="Dia" value={selectedDate} onChange={event => setSelectedDate(event.target.value)}>{dates.map(date => <option key={date} value={date}>{date.split('-').reverse().join('/')}</option>)}</select> : <select aria-label="Ciclo de fechamento" value={selectedPeriod} onChange={event => setSelectedPeriod(event.target.value)}><option value="">Último ciclo</option>{periods.map(item => <option key={item.chave} value={item.chave}>{item.rotulo}</option>)}</select>}
      </div>
    </div>
    {noData ? <div className="empty-state"><strong>Nenhum dia importado ainda</strong><p>Importe as planilhas do dia para ver horas extras, pendências e comparações neste painel.</p>{onGoToImport && <button type="button" className="btn btn-primary" onClick={onGoToImport}>Importar o primeiro dia</button>}</div> : <>
    <AttentionPanel analytics={analytics} />
    <ExecutiveCards summary={report.summary} delta={delta} faltas={faltas.length} selectedBucket={selectedBucket} onSelectBucket={setSelectedBucket} bucketDetails={bucketDetails} />
    <DashboardCharts analytics={analytics} />
    <div className="dash-two">
      <section className="card dash-card" aria-labelledby="rank-title"><h3 id="rank-title">Top 15 colaboradores por H.E.1</h3><p className="chart-explanation">Quem concentra mais hora extra no período. Use para priorizar conferências e justificativas.</p>{ranking.length ? <ol className="rank-list">{ranking.map(row => <li key={row.motorista}><span>{row.motorista}</span><strong className="num">{fmt(row.he1min)}</strong></li>)}</ol> : <p className="muted">Nenhum registro no filtro.</p>}</section>
      <section className="card dash-card" aria-labelledby="setor-title"><h3 id="setor-title">H.E.1 por setor / motivo</h3><p className="chart-explanation">Toque em um setor para ver as pessoas dele e achar quem está sem setor no cadastro.</p>{setores.map(([name, row]) => <button type="button" className={`executive-bar-row ${selectedSector === name ? 'selected' : ''}`} key={name} aria-expanded={selectedSector === name} onClick={() => setSelectedSector(current => current === name ? '' : name)}><span>{name}</span><i><em style={{ width: `${Math.max(3, row.he1min / maxSetor * 100)}%` }} /></i><strong className="num">{fmt(row.he1min)}</strong></button>)}{!setores.length && <p className="muted">Nenhum setor no filtro.</p>}{selectedSector && <div className="sector-drilldown"><div className="sector-drilldown-heading"><b>{selectedSector}</b><small>{selectedSectorPeople.length} pessoa(s)</small></div>{selectedSectorPeople.map(person => <div className="sector-person-row" key={person.motorista}><span>{person.motorista}</span><strong className="num">{fmt(person.totalHEmin)}</strong></div>)}{!selectedSectorPeople.length && <small>Nenhuma pessoa encontrada neste recorte.</small>}{selectedSector === 'Sem setor' && <small className="sector-warning">Esses nomes não foram associados a um setor do cadastro.</small>}</div>}</section>
    </div>
    <div className="dash-two">
      <section className="card dash-card" aria-labelledby="evo-title"><h3 id="evo-title">Evolução por fechamento</h3><p className="chart-explanation">{period?.rotulo || 'Sem período disponível'}</p><p className={`evo-line ${delta == null ? '' : delta <= 0 ? 'positive' : 'negative'}`}>{delta == null ? 'Sem dados do ciclo anterior para comparar.' : `${delta <= 0 ? 'Redução' : 'Aumento'} de ${fmt(Math.abs(delta))} em relação ao ciclo anterior.`}</p></section>
      <ExecutiveEvents events={faltas} />
    </div>
    <section className="card dash-card recs" aria-labelledby="recs-title"><h3 id="recs-title">O que conferir antes de fechar</h3><p className="chart-explanation">Leituras automáticas dos números acima para orientar a conversa com a liderança e as próximas ações do RH.</p><div className="recommendation-grid"><article><b>{ranking.length ? `${Math.min(20, ranking.length)} pessoas concentram ${top20Share}% da H.E.1 do período` : 'A concentração por motorista ainda não está disponível'}</b><span>Use o ranking para conferir recorrência, cobertura de férias e justificativas dos maiores volumes.</span></article><article><b>“Dentro do padrão” precisa ser acompanhado</b><span>{fmt(report.summary.heDentroPadraoMin || 0)} estão dentro da variação prevista. Esse volume pode indicar programação regular ou necessidade de revisar a tolerância.</span></article><article><b>{report.summary.motoristasSemPadrao || 0} lançamento(s) sem referência válida de horário padrão</b><span>{fmt(semPadraoMin)} ainda não pode ser classificado como dentro ou fora do padrão. Corrigir o cadastro evita distorção no painel.</span></article><article><b>Conferir o total antes de apresentar</b><span>Compare o total de {fmt(report.summary.totalHEmin || 0)} com o banco de horas e as folhas do período antes da reunião.</span></article></div></section>
    </>}
  </section>;
}
