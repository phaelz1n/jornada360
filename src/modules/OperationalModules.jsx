import { useEffect, useMemo, useState } from 'react';
import { calculateExpectedExtra, normalizeDriverName, summarizeDay } from '../processamento/processamento-model.js';
import { competenciaParaData } from '../relatorios/competencia.js';
import { consultarDia, consultarPeriodo } from '../relatorios/relatorio-query.js';
import { asArray } from '../utils/collections.js';
import { deleteDriver, mergeDriverDocuments, saveDriver } from '../lib/firestore-writes.js';
import { normalizeSnapshotDateKey } from '../dados/snapshot-history.js';
import { duplicateDriverError, findSimilarDriverNames, mergeDuplicateDrivers, preferDuplicateKeep } from '../cadastro/motoristas-duplicates.js';
import { buildReportCsv, formatReportTimes } from '../relatorios/relatorio-export.js';

function duplicateTokens(name) {
  return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/).filter(Boolean);
}

function possibleDuplicate(name, candidates) {
  const tokens = duplicateTokens(name);
  const first = tokens[0];
  const last = tokens.at(-1);
  if (!first || !last) return false;
  return candidates.some(candidate => {
    if (candidate === name) return false;
    const other = duplicateTokens(candidate);
    const firstSimilar = other[0] === first || (first.startsWith(other[0]) && other[0].length >= 4) || (other[0].startsWith(first) && first.length >= 4);
    return firstSimilar && other.at(-1) === last;
  });
}

export function ProcessingPanel({ items = [] }) {
  items = asArray(items);
  const summary = summarizeDay(items);
  const pending = items.filter(item => item.precisaVerificar || item.status === 'pendente').length;
  const shown = items.slice(0, 50);
  return <section className="panel" aria-labelledby="proc-title"><div className="panel-head"><div><span className="eyebrow">Processamento</span><h2 id="proc-title">Comparação automática</h2><p>O cruzamento entre ponto, escala e rastreador usa o mesmo dia que alimenta o checklist e os relatórios.</p></div></div><div className="stat-strip"><div className="stat"><strong className="num">{summary.registros}</strong><small>registros carregados</small></div><div className={`stat ${pending ? 'warn' : ''}`}><strong className="num">{pending}</strong><small>pendências para revisar</small></div><div className="stat"><strong className="num">{summary.he1min}</strong><small>min de HE.1</small></div><div className="stat"><strong className="num">{summary.he2min}</strong><small>min de HE.2</small></div><div className="stat"><strong className="num">{summary.he3min}</strong><small>min de HE.3</small></div><div className="stat"><strong className="num">{summary.interjornada}</strong><small>interjornadas</small></div><div className="stat"><strong className="num">{summary.intrajornada}</strong><small>intrajornadas</small></div></div>{items.length > 0 && <><h3 className="list-title">Cruzamento por motorista</h3><div className="comparison-list">{shown.map(item => { const stops = asArray(item.paradasRastreador); return <article className="comparison-row" key={item.motorista}><div><strong>{item.motorista}</strong><small>{item.statusCruzamento || 'sem comparação'}{item.escala?.linha ? ` · ${item.escala.linha}` : ''}</small></div><div className="comparison-stops">{stops.map(stop => <span className={`stop-badge ${stop.status}`} key={`${stop.horario}-${stop.local}`}>{stop.horario} · {stop.status === 'possivel-transito' ? 'possível trânsito' : stop.status === 'nova' ? 'parada nova' : stop.status === 'confirmada' ? 'confirmada' : 'normal'}{stop.diferencaMin != null ? ` (${stop.diferencaMin} min)` : ''}</span>)}{!stops.length && <small>Sem paradas detalhadas no rastreador</small>}</div></article>; })}</div>{items.length > shown.length && <p className="muted">Mostrando {shown.length} de {items.length} motoristas.</p>}</>}{!items.length && <div className="empty-state"><strong>Nada para comparar ainda</strong><p>Importe as planilhas do dia para iniciar o cruzamento entre ponto, escala e rastreador.</p></div>}</section>;
}

export function DateCalendar({ snapshots = [], selected, onSelect, allowAny = false }) {
  snapshots = asArray(snapshots);
  const dates = [...new Set(snapshots.map(snapshot => typeof snapshot === 'string' ? snapshot : snapshot?.dateKey).filter(value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))))].sort();
  if (!dates.length && !allowAny) return null;
  const fallbackDate = dates.at(-1) || new Date().toISOString().slice(0, 10);
  const selectedKey = /^\d{4}-\d{2}-\d{2}$/.test(String(selected || '')) ? selected : fallbackDate;
  const selectedDate = new Date(`${selectedKey}T12:00:00`);
  const safeDate = Number.isNaN(selectedDate.getTime()) ? new Date() : selectedDate;
  const [month, setMonth] = useState(safeDate.getMonth());
  const [year, setYear] = useState(safeDate.getFullYear());
  const [open, setOpen] = useState(false);
  const available = new Set(dates);
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  function moveMonth(amount) { const next = new Date(year, month + amount, 1); setMonth(next.getMonth()); setYear(next.getFullYear()); }
  const label = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(year, month, 1));
  return <div className="report-date-picker"><button type="button" className="report-date-field" aria-haspopup="dialog" onClick={() => setOpen(value => !value)} aria-expanded={open}>{selectedKey.split('-').reverse().join('/')}<span aria-hidden="true">▾</span></button>{open && <div className="report-calendar" role="dialog" aria-label="Escolher dia"><div className="report-calendar-head"><strong>{label}</strong><div><button type="button" onClick={() => moveMonth(-1)} aria-label="Mês anterior">‹</button><button type="button" onClick={() => moveMonth(1)} aria-label="Próximo mês">›</button></div></div><div className="report-calendar-week">{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div><div className="report-calendar-grid">{cells.map((day, index) => { if (!day) return <span className="empty" key={`empty-${index}`} />; const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`; const weekday = new Date(year, month, day).getDay(); const weekend = weekday === 0 || weekday === 6; const hasReport = allowAny || available.has(date); return <button key={date} type="button" disabled={!hasReport} className={`${date === selectedKey ? 'selected' : ''} ${hasReport ? 'available' : 'unavailable'} ${weekend ? 'weekend' : ''}`} onClick={() => { onSelect(date); setOpen(false); }}>{day}</button>; })}</div>{!allowAny && <small><i className="calendar-dot available-dot" /> com relatório <i className="calendar-dot unavailable-dot" /> sem relatório</small>}</div>}</div>;
}

const AvailableReportDays = DateCalendar;

function isLegacyAutomaticJustification(value) {
  const text = String(value || '').trim();
  return /^A escala indica a rota(?:\s*\/\s*cliente)?\s*[“\"]?.+?[”\"]?\s+fora do horário padrão; falta confirmação do rastreador/i.test(text);
}

function reportJustification(item, remoteJustification = '') {
  const remote = String(remoteJustification || '').trim();
  if (remote) return remote;
  const saved = String(item.justificativa || '').trim();
  if (saved && !isLegacyAutomaticJustification(saved)) return saved;
  const suggested = String(item.justificativaSugerida || '').trim();
  return isLegacyAutomaticJustification(suggested) ? '' : suggested;
}

function ReportsPanelBody({ items = [], snapshots = [], initialDate, motoristas = [], checklistDetails = {} }) {
  items = asArray(items);
  snapshots = asArray(snapshots);
  const [mode, setMode] = useState('dia');
  const latestDate = snapshots.map(snapshot => snapshot.dateKey).filter(Boolean).sort().at(-1) || new Date().toISOString().slice(0, 10);
  const [dateKey, setDateKey] = useState(initialDate || latestDate);
  const [periodKey, setPeriodKey] = useState('');
  const [sector, setSector] = useState('Todos');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const cadastro = useMemo(() => asArray(motoristas).reduce((result, driver) => {
    const key = normalizeDriverName(driver.nome);
    if (!key) return result;
    const current = result[key];
    const currentHasPattern = Array.isArray(current?.horarios) && current.horarios.length >= 2;
    const nextHasPattern = Array.isArray(driver?.horarios) && driver.horarios.length >= 2;
    if (!current || nextHasPattern || !currentHasPattern) result[key] = driver;
    return result;
  }, {}), [motoristas]);
  const sourceSnapshots = (snapshots.length ? snapshots : (items.length ? [{ dateKey, items }] : [])).map(snapshot => ({
    ...snapshot,
    items: asArray(snapshot?.items).map(item => ({ ...item, justificativa: reportJustification(item, checklistDetails[snapshot.dateKey]?.[String(item.motorista || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')]?.justificativa) }))
  }));
  useEffect(() => {
    const available = snapshots.map(snapshot => snapshot.dateKey).filter(Boolean).sort();
    if (available.length && !available.includes(dateKey)) setDateKey(available.at(-1));
  }, [snapshots, dateKey]);
  useEffect(() => {
    if (initialDate && initialDate !== dateKey) setDateKey(initialDate);
  }, [initialDate]);
  useEffect(() => {
    const select = document.querySelector('.report-filters select[aria-label="Filtrar por categoria"]');
    if (!select) return;
    ['Rastreio divergente', 'Fora do padrão'].forEach(label => {
      if (![...select.options].some(option => option.value === label)) select.add(new Option(label, label));
    });
  });
  const periods = useMemo(() => [...new Map(sourceSnapshots.map(snapshot => { const period = competenciaParaData(snapshot.dateKey); return [period.chave, period]; })).values()], [sourceSnapshots]);
  const selectedPeriod = periods.find(period => period.chave === periodKey) || (dateKey ? competenciaParaData(dateKey) : periods[0]);
  const sectors = useMemo(() => ['Todos', ...new Set(sourceSnapshots.flatMap(snapshot => asArray(snapshot.items).map(item => item.setorAtual || item.setor || 'Sem setor')))], [sourceSnapshots]);
  const report = useMemo(() => mode === 'dia' ? consultarDia(sourceSnapshots, dateKey, { setor: sector, motorista: search, categoria: category }, cadastro) : consultarPeriodo(sourceSnapshots, selectedPeriod || { inicio: dateKey, fim: dateKey }, { setor: sector, motorista: search, categoria: category }, cadastro), [mode, sourceSnapshots, dateKey, selectedPeriod, sector, search, category, cadastro]);
  const summary = report.summary;
  const format = value => `${Math.floor(value / 60)}h${String(value % 60).padStart(2, '0')}`;
  const filtered = report.items.map(item => category === 'Fora do padrão' ? { ...item, he1str: `Fora: ${formatReportTimes(item.horariosForaPadrao) || 'verificar batidas'} · Excedente: ${format(item.heAcimaPadraoMin || 0)}` } : item);
  function downloadCsv() {
    const lines = buildReportCsv(filtered);
    const url = URL.createObjectURL(new Blob([`\ufeff${lines}`], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'jornada360-relatorio.csv'; link.click(); URL.revokeObjectURL(url);
  }
  const shownRows = filtered.slice(0, 30);
  const sign = value => (value || 0) >= 0 ? '+' : '';
  return <section className="panel" aria-labelledby="rep-title"><div className="panel-head"><div><span className="eyebrow">Relatórios</span><h2 id="rep-title">Resumo de horas extras</h2><p>Visão diária e por período de fechamento, atualizada com cada importação.</p></div></div><div className="report-mode segmented" role="group" aria-label="Tipo de consulta"><button type="button" aria-pressed={mode === 'dia'} onClick={() => setMode('dia')}>Por dia</button><button type="button" aria-pressed={mode === 'periodo'} onClick={() => setMode('periodo')}>Por período</button></div><div className="report-filters">{mode === 'dia' ? <input type="date" value={dateKey} onChange={event => setDateKey(event.target.value)} aria-label="Data do relatório" /> : <select value={periodKey} onChange={event => setPeriodKey(event.target.value)} aria-label="Período de fechamento"><option value="">Selecione o período</option>{periods.map(period => <option key={period.chave} value={period.chave}>{period.rotulo}</option>)}</select>}<input value={search} onChange={event => setSearch(event.target.value)} placeholder="Pesquisar motorista" aria-label="Pesquisar motorista" /><select value={sector} onChange={event => setSector(event.target.value)} aria-label="Filtrar por setor">{sectors.map(option => <option key={option}>{option}</option>)}</select><select value={category} onChange={event => setCategory(event.target.value)} aria-label="Filtrar por categoria"><option>Todos</option><option>HE.1</option><option>HE.2</option><option>HE.3</option><option>Interjornada</option><option>Intrajornada</option></select><button type="button" className="btn btn-secondary" onClick={downloadCsv}>Baixar CSV</button></div><div className="stat-strip"><article className="stat stat-lg"><strong className="num">{format(summary.totalHEmin || 0)}</strong><small>{mode === 'dia' ? 'HE total do dia' : 'HE total do período'}</small></article><article className="stat stat-lg"><strong className={`num ${(summary.excedenteVsMetaMin || 0) > 0 ? 'negative' : 'positive'}`}>{sign(summary.excedenteVsMetaMin)}{format(summary.excedenteVsMetaMin || 0)}</strong><small>Excedente vs meta {format(summary.metaDiaMin || 0)}</small></article><article className="stat stat-lg"><strong className="num negative">{format(summary.heAcimaPadraoMin || 0)}</strong><small>HE acima do padrão cadastrado</small></article><article className="stat stat-lg"><strong className="num positive">{format(summary.heDentroPadraoMin || 0)}</strong><small>HE dentro do padrão cadastrado</small></article><article className="stat stat-lg"><strong className="num">{summary.motoristasComHE || 0}</strong><small>motoristas com HE ({summary.motoristasSemPadrao || 0} sem padrão)</small></article></div><div className="stat-strip stat-strip-sm"><div className="stat"><strong className="num">{format(summary.he1min)}</strong><small>HE.1</small></div><div className="stat"><strong className="num">{format(summary.he2min)}</strong><small>HE.2</small></div><div className="stat"><strong className="num">{format(summary.he3min)}</strong><small>HE.3</small></div><div className="stat"><strong className="num">{summary.interjornada}</strong><small>interjornadas</small></div><div className="stat"><strong className="num">{summary.intrajornada}</strong><small>intrajornadas</small></div></div>{shownRows.length > 0 && <div className="table-wrap"><table className="data-grid report-grid"><caption className="sr-only">Horas extras por motorista</caption><thead><tr><th scope="col">Motorista</th><th scope="col" className="num">HE.1</th><th scope="col" className="num">HE.2</th><th scope="col" className="num">HE.3</th></tr></thead><tbody>{shownRows.map(item => <tr key={`${item.motorista}-${item.dateKey || ''}-${item.batidas || ''}`}><th scope="row"><b>{item.motorista}</b><small>{item.setorAtual || item.setor || 'Sem setor'}{item.dateKey ? ` · ${item.dateKey.split('-').reverse().join('/')}` : ''}</small></th><td className="num" data-label="HE.1">{item.he1str || format(item.he1min || 0)}</td><td className="num" data-label="HE.2">{item.he2str || format(item.he2min || 0)}</td><td className="num" data-label="HE.3">{item.he3str || format(item.he3min || 0)}</td></tr>)}</tbody></table></div>}{filtered.length > shownRows.length && <p className="muted">Mostrando {shownRows.length} de {filtered.length} registros. Refine os filtros ou baixe o CSV para ver todos.</p>}{!filtered.length && <div className="empty-state"><strong>Nenhum registro para esses filtros</strong><p>Troque o dia ou o período, ou limpe a pesquisa e os filtros de setor e categoria.</p></div>}</section>;
}

export function ReportsPanel(props) {
  const snapshots = [...new Map(asArray(props.snapshots).map(snapshot => [normalizeSnapshotDateKey(snapshot.dateKey), { ...snapshot, dateKey: normalizeSnapshotDateKey(snapshot.dateKey) }])).values()];
  const [selected, setSelected] = useState(() => snapshots.map(item => item.dateKey).filter(Boolean).sort().at(-1) || new Date().toISOString().slice(0, 10));
  return <>{snapshots.length > 0 && <div className="history-picker"><b>Dia do relatório</b><AvailableReportDays snapshots={snapshots} selected={selected} onSelect={setSelected} /></div>}<ReportsPanelBody {...props} snapshots={snapshots} initialDate={selected} /></>;
}

export function RegistersPanel({ items = [], drivers = [], acceptedPairs = [], onDeleted }) {
  items = asArray(items);
  drivers = asArray(drivers);
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(null);
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [patternFilter, setPatternFilter] = useState('todos');
  const [sectorFilter, setSectorFilter] = useState('todos');
  const pageSize = 25;
  const records = useMemo(() => {
    return mergeDuplicateDrivers(drivers, items).map(group => ({ ...group.driver, duplicateCount: group.duplicateCount })).sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
  }, [drivers, items]);
  const filteredRecords = records.filter(driver => {
    const matchesName = String(driver.nome).toLocaleLowerCase('pt-BR').includes(filter.toLocaleLowerCase('pt-BR'));
    const hasPattern = driver.horarios?.length >= 2;
    const matchesPattern = patternFilter === 'todos' || (patternFilter === 'sem-padrao' ? !hasPattern : hasPattern);
    const matchesSector = sectorFilter === 'todos' || (driver.setor || driver.categoria || 'Sem setor') === sectorFilter;
    return matchesName && matchesPattern && matchesSector;
  });
  const sectors = [...new Set(records.map(driver => driver.setor || driver.categoria || 'Sem setor'))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filteredRecords.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const similarNames = findSimilarDriverNames(drivers, acceptedPairs);
  const similarNameSet = new Set(similarNames.flat());
  const duplicateNames = similarNameSet;
  const complete = records.filter(driver => driver.horarios?.length >= 2).length;
  function defaultJornadaBaseMin(nome, setor = '') { const setorNormalizado = normalizeDriverName(setor); if (setorNormalizado.includes('SUPERVISOR')) return 660; return normalizeDriverName(nome) === 'WLADIMIR' ? 528 : 440; }
  function formatJornadaBase(minutos) { const total = Number(minutos) || 440; return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }
  function openEditor(driver) { const jornadaBaseMin = Number(driver.jornadaBaseMin) || defaultJornadaBaseMin(driver.nome, driver.setor || driver.categoria); const horarios = Array.isArray(driver.horarios) ? [...driver.horarios] : []; setEditing(driver.nome); setDraft({ ...driver, jornadaBaseMin, horarios, extraNormalPadrao: calculateExpectedExtra(horarios, jornadaBaseMin).extraNormalPadrao }); setNotice(''); }
  function newDriver() { openEditor({ nome: '', setor: 'Motoristas', horarios: [], jornadaBaseMin: 440, extraNormalPadrao: 0, padraoStatus: 'pendente' }); }
  function updateSchedule(index, value) { setDraft(current => { const horarios = current.horarios.map((hour, position) => position === index ? value : hour); return { ...current, horarios, extraNormalPadrao: calculateExpectedExtra(horarios, current.jornadaBaseMin).extraNormalPadrao }; }); }
  function addSchedule() { setDraft(current => ({ ...current, horarios: [...current.horarios, ''] })); }
  function removeSchedule(index) { setDraft(current => { const horarios = current.horarios.filter((_, position) => position !== index); return { ...current, horarios, extraNormalPadrao: calculateExpectedExtra(horarios, current.jornadaBaseMin).extraNormalPadrao }; }); }
  function updateJornadaBase(value) { setDraft(current => ({ ...current, jornadaBaseMin: Number(value), extraNormalPadrao: calculateExpectedExtra(current.horarios, value).extraNormalPadrao })); }
  async function saveDraft(event) {
    event.preventDefault();
    const nome = String(draft?.nome || '').trim();
    if (!nome) { setNotice('Informe o nome do motorista.'); return; }
    const duplicateError = duplicateDriverError(drivers, nome, editing || '');
    if (duplicateError) { setNotice(duplicateError); return; }
    const horarios = (draft.horarios || []).map(value => String(value).trim()).filter(Boolean);
    const jornadaBaseMin = Number(draft.jornadaBaseMin) || defaultJornadaBaseMin(nome, draft.setor);
    const payload = { ...draft, nome, horarios, jornadaBaseMin, extraNormalPadrao: calculateExpectedExtra(horarios, jornadaBaseMin).extraNormalPadrao, padraoStatus: horarios.length >= 2 ? 'completo' : 'pendente' };
    try { await saveDriver(payload); setNotice('Cadastro salvo.'); setEditing(nome); setDraft(payload); } catch { setNotice('Não foi possível salvar agora; tente novamente.'); }
  }
  async function removeDraft() {
    const nome = String(draft?.nome || '').trim();
    if (!nome || !window.confirm(`Excluir o cadastro de “${nome}”? Os históricos não serão apagados.`)) return;
    try { const deletedId = await deleteDriver(draft); onDeleted?.(deletedId); setEditing(null); setDraft(null); setNotice('Cadastro excluído.'); } catch { setNotice('Não foi possível excluir o cadastro.'); }
  }
  async function mergePair(pair) {
    const [keepName, removeName] = preferDuplicateKeep(drivers, pair);
    const keep = drivers.find(driver => driver.nome === keepName);
    const remove = drivers.find(driver => driver.nome === removeName);
    if (!keep || !remove || !window.confirm(`Manter “${keep.nome}” e excluir o cadastro “${remove.nome}”? Históricos não serão apagados.`)) return;
    try { await mergeDriverDocuments(keep, remove); setNotice(`Cadastro “${remove.nome}” mesclado em “${keep.nome}”. Atualize a tela para conferir.`); } catch { setNotice('Não foi possível mesclar os cadastros.'); }
  }
  return <section className="panel register-module" aria-labelledby="reg-title"><div className="register-hero"><div><span className="eyebrow">Cadastro operacional</span><h2 id="reg-title">Motoristas e padrões</h2><p>O padrão cadastrado é a fonte dos cálculos da jornada. A planilha diária atualiza apenas os registros operacionais.</p></div><button className="btn btn-primary register-new-button" type="button" onClick={newDriver}>Novo motorista <span aria-hidden="true">+</span></button></div><div className="register-metrics"><article><strong>{records.length}</strong><span>Motoristas cadastrados</span></article><article><strong>{complete}</strong><span>Com padrão completo</span></article><article className={records.length - complete ? 'warning' : ''}><strong>{records.length - complete}</strong><span>Pendentes de padrão</span></article></div><div className="register-toolbar"><input className="register-search" value={filter} onChange={event => { setFilter(event.target.value); setPage(1); }} placeholder="Pesquisar motorista" aria-label="Pesquisar motorista" /><select className="register-pattern-filter" value={patternFilter} onChange={event => { setPatternFilter(event.target.value); setPage(1); }} aria-label="Filtrar padrão"><option value="todos">Todos os cadastros</option><option value="sem-padrao">Somente sem padrão</option><option value="com-padrao">Somente com padrão</option></select><select className="register-sector-filter" value={sectorFilter} onChange={event => { setSectorFilter(event.target.value); setPage(1); }} aria-label="Filtrar setor"><option value="todos">Todos os setores</option>{sectors.map(sector => <option key={sector} value={sector}>{sector}</option>)}</select><span>{filteredRecords.length} exibidos</span></div><div className="register-pagination"><button type="button" className="btn btn-secondary btn-sm" disabled={currentPage === 1} onClick={() => setPage(value => Math.max(1, value - 1))}>← Anterior</button><span>Página {currentPage} de {totalPages}</span><button type="button" className="btn btn-secondary btn-sm" disabled={currentPage === totalPages} onClick={() => setPage(value => Math.min(totalPages, value + 1))}>Próxima →</button></div>{!visible.length && <div className="empty-state"><strong>Nenhum motorista encontrado</strong><p>Ajuste a pesquisa ou os filtros para ver mais cadastros.</p></div>}<div className="register-list modern-register-list">{visible.map(driver => { const hasPattern = driver.horarios?.length >= 2; return <button className="register-card" type="button" key={driver.nome} onClick={() => openEditor(driver)}><span className="register-avatar" aria-hidden="true">{driver.nome?.[0]?.toUpperCase() || '?'}</span><span className="register-card-copy"><strong>{driver.nome}</strong><small>{driver.setor || driver.categoria || 'Sem setor'} · {hasPattern ? `${driver.horarios.length / 2} período(s) cadastrado(s)` : 'Padrão pendente'}</small><small className="register-journey-badge">Jornada: {formatJornadaBase(driver.jornadaBaseMin || defaultJornadaBaseMin(driver.nome, driver.setor || driver.categoria))}</small></span>{duplicateNames.has(driver.nome) && <small className="badge badge-warn register-duplicate-warning">Possível duplicidade</small>}<span className={`register-status ${hasPattern ? 'complete' : 'pending'}`}>{hasPattern ? 'Completo' : 'Pendente'}</span><span className="register-arrow" aria-hidden="true">→</span></button>; })}</div>{editing !== null && draft && <div className="register-editor-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setEditing(null); }}><form className="register-editor" role="dialog" aria-modal="true" aria-labelledby="editor-title" onSubmit={saveDraft} onKeyDown={event => { if (event.key === 'Escape') setEditing(null); }}><div className="register-editor-head"><div><span className="eyebrow">PADRÃO DO MOTORISTA</span><h3 id="editor-title">{draft.nome || 'Novo motorista'}</h3></div><button type="button" className="icon-btn register-close" onClick={() => setEditing(null)} aria-label="Fechar editor">×</button></div><label>Nome<input value={draft.nome || ''} onChange={event => setDraft(current => ({ ...current, nome: event.target.value }))} required /></label><label>Setor<select value={draft.setor || 'Motoristas'} onChange={event => setDraft(current => ({ ...current, setor: event.target.value }))}><option>Motoristas</option><option>ADM</option><option>Manutenção</option><option>Reserva</option><option>Cobre férias</option><option>Folguista</option><option>Supervisor</option><option>Sem setor</option></select></label><div className="register-editor-section"><div><strong>Horários da jornada</strong><small>Cadastre entrada e saída em sequência. Você pode adicionar quantos períodos forem necessários.</small></div>{draft.horarios?.map((hour, index) => <div className="schedule-input" key={`schedule-${index}`}><span>{index % 2 === 0 ? 'Entrada' : 'Saída'} {Math.floor(index / 2) + 1}</span><input type="time" value={hour} onChange={event => updateSchedule(index, event.target.value)} /><button type="button" onClick={() => removeSchedule(index)} aria-label={`Remover horário ${index + 1}`}>×</button></div>)}<button type="button" className="secondary-button" onClick={addSchedule}>Adicionar horário</button></div><label>Jornada-base<select value={draft.jornadaBaseMin || 480} onChange={event => updateJornadaBase(event.target.value)}><option value="440">07:20</option><option value="480">08:00</option><option value="528">08:48</option><option value="660">11:00</option></select><small>Escolha a jornada contratual usada para calcular a hora extra prevista.</small></label><label>Extra prevista (minutos)<input type="number" min="0" value={draft.extraNormalPadrao ?? 0} readOnly /><small>Calculada automaticamente pela soma dos horários cadastrados menos a jornada-base.</small></label>{notice && <p className={`notice ${/^(Não foi|Informe|Já existe|Existe)/.test(notice) ? 'notice-error' : 'notice-ok'}`} role="status">{notice}</p>}<div className="register-editor-actions"><button className="btn btn-primary" type="submit">Salvar padrão <span aria-hidden="true">✓</span></button>{editing && <button type="button" className="btn btn-danger register-delete-button" onClick={removeDraft}>Excluir cadastro</button>}</div></form></div>}</section>;
}




