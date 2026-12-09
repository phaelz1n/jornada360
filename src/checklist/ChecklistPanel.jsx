import { useEffect, useMemo, useState } from 'react';
import { createChecklistState, mergeChecklistDetails, toggleOne } from './checklist-model.js';
import { snapshotItemsToChecklist } from './checklist-adapter.js';

function evidenceState(item) {
  if (item.interjornadaProblema || item.intervaloObrigatorioAusente || item.rastreadorStatus === 'sem-evidencia') return 'problem';
  if (item.padraoSuspeito || item.intervaloMenorUmaHora || item.linhaExtraCandidata || item.foraDaEscalaProblema || (item.extraAuditoriaStatus && item.extraAuditoriaStatus !== 'sem-extra') || item.rastreadorStatus === 'divergente') return 'attention';
  return item.rastreadorStatus === 'confirmado' ? 'ok' : '';
}

function evidenceText(evidence) {
  if (evidence.motivo === 'fora-da-escala') return `✕ veículo rodou às ${evidence.horario || 'horário não informado'} fora da escala${evidence.escalaHorario ? ` (escala: ${evidence.escalaHorario})` : ''}`;
  if (evidence.status === 'confirmada') return `✓ rastreio próximo${evidence.linhaEscala ? ` — escala: ${evidence.linhaEscala}` : ''}`;
  if (evidence.motivo === 'fim-do-rastreio') return '✕ veículo parou antes deste ponto';
  if (evidence.motivo === 'rastreio-encontrado-sem-parada-proxima') return '⚠ rastreio encontrado na Cobli, mas sem parada próxima para confirmar este horário';
  if (evidence.motivo === 'nenhuma-parada-proxima') return '✕ sem rastreio próximo';
  return `✕ ${evidence.motivo || 'sem rastreio próximo'}`;
}

function formatMinutes(value) {
  const minutes = Math.max(0, Number(value) || 0);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function ChecklistPanel({ snapshotItems, snapshots = [], dateKey = 'latest' }) {
  const selectedSnapshot = snapshots.find(snapshot => snapshot.dateKey === dateKey);
  const sourceItems = selectedSnapshot?.items || snapshotItems || [];
  const items = useMemo(() => snapshotItemsToChecklist(sourceItems), [sourceItems]);
  const [state, setState] = useState(() => createChecklistState(items));
  const [category, setCategory] = useState('Todos');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [details, setDetails] = useState({});
  const [expanded, setExpanded] = useState({});
  const [loadedRemote, setLoadedRemote] = useState(false);
  useEffect(() => { setState(createChecklistState(items)); }, [dateKey, items]);
  useEffect(() => { setDetails(current => { const next = { ...current }; items.forEach(item => { if (item.justificativaSugerida && !next[item.id]) next[item.id] = { justificativa: item.justificativaSugerida }; }); return next; }); }, [items]);
  useEffect(() => { let active = true; import('../lib/firestore-store.js').then(({ firestoreStore }) => firestoreStore.get(`checklist/${dateKey}`)).then(saved => { if (!active || !saved) return; setState(current => ({ ...current, validatedIds: saved.validatedIds || [] })); setDetails(mergeChecklistDetails(saved.details || saved.caseState || {}, items)); }).catch(() => {}).finally(() => { if (active) setLoadedRemote(true); }); return () => { active = false; }; }, [dateKey, items]);
  useEffect(() => {
    if (!items.length || !loadedRemote) return undefined;
    const timer = setTimeout(async () => {
      window.dispatchEvent(new CustomEvent('jornada360:sync-start'));
      try {
        const { saveChecklistSnapshot } = await import('../lib/firestore-writes.js');
        await saveChecklistSnapshot({ validatedIds: state.validatedIds, itemIds: state.itemIds, details }, dateKey);
        window.dispatchEvent(new CustomEvent('jornada360:sync-success'));
      } catch (error) {
        window.dispatchEvent(new CustomEvent('jornada360:sync-error', { detail: { message: error?.message || 'Não foi possível salvar o checklist.' } }));
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [dateKey, state, items, details, loadedRemote]);
  const filtered = useMemo(() => items.filter(item => (category === 'Todos' || item.setor === category) && (statusFilter === 'Todos' || evidenceState(item) === statusFilter)), [category, items, statusFilter]);
  const allVisible = filtered.length > 0 && filtered.every(item => state.validatedIds.includes(item.id));
  function updateDetail(id, key, value) { setDetails(current => ({ ...current, [id]: { ...current[id], [key]: value } })); }
  const TONE_LABEL = { problem: 'Problema', attention: 'Revisar', ok: 'Confirmado', suspect: 'Suspeito' };
  return <section className="panel checklist-panel" aria-labelledby="chk-title">
    <div className="panel-head"><div><span className="eyebrow">Validação do dia</span><h2 id="chk-title">Checklist da jornada</h2><p>Marque os casos já revisados. Abra um motorista para ver batidas, padrão, rastreio e divergências.</p></div><span className="badge badge-ok num" role="status">{state.validatedIds.length}/{items.length} validados</span></div>
    <ul className="checklist-legend" aria-label="Legenda das cores"><li><i className="legend-dot problem" />Problema identificado ou inter/intrajornada irregular</li><li><i className="legend-dot attention" />Possível problema para revisar</li><li><i className="legend-dot ok" />Conferido, sem problema</li></ul>
    <div className="checklist-toolbar"><select value={category} onChange={event => setCategory(event.target.value)} aria-label="Filtrar por categoria"><option>Todos</option><option>Motoristas</option><option>Cobre férias</option><option>Reserva</option><option>Folguista</option></select><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label="Filtrar situação"><option value="Todos">Todas as situações</option><option value="problem">Problemas (vermelho)</option><option value="attention">Para revisar (amarelo)</option><option value="ok">Sem problema (verde)</option></select><button type="button" className="btn btn-secondary" onClick={() => setState(current => ({ ...current, validatedIds: allVisible ? current.validatedIds.filter(id => !filtered.some(item => item.id === id)) : [...new Set([...current.validatedIds, ...filtered.map(item => item.id)])] }))} disabled={!filtered.length}>{allVisible ? 'Desmarcar visíveis' : 'Validar todos visíveis'}</button><label className="btn btn-ghost file-btn backup-button">Carregar backup JSON<input type="file" accept=".json" onChange={async event => { const file = event.target.files?.[0]; if (file) { const { readBackupFile } = await import('../dados/backup-loader.js'); setState(createChecklistState(await readBackupFile(file))); } }} /></label></div>
    {!items.length && <div className="empty-state"><strong>Nenhum caso para conferir neste dia</strong><p>Importe as planilhas do dia, ou escolha outra data no calendário acima.</p></div>}
    {items.length > 0 && !filtered.length && <div className="empty-state"><strong>Nenhum caso com esses filtros</strong><p>Troque a categoria ou a situação para ver os demais motoristas.</p></div>}
    <div className="checklist-list">{filtered.map(item => { const checked = state.validatedIds.includes(item.id); const detail = details[item.id] || {}; const open = expanded[item.id]; const tone = evidenceState(item); return <div className={`checklist-card ${checked ? 'checked' : ''} checklist-${tone || 'none'}`} key={item.id}><div className="checklist-row"><label className="check-toggle"><input type="checkbox" checked={checked} onChange={() => setState(current => toggleOne(current, item.id))} aria-label={`Validar ${item.motorista}`} /><span className="fake-check" aria-hidden="true">{checked ? '✓' : ''}</span></label><button type="button" className="checklist-expand" aria-expanded={Boolean(open)} onClick={() => setExpanded(current => ({ ...current, [item.id]: !current[item.id] }))}><span className="checklist-person"><strong>{item.motorista}</strong><small>{item.setor} · {item.resumo}</small></span>{tone && <span className={`badge badge-${tone === 'problem' ? 'danger' : tone === 'attention' ? 'warn' : 'ok'}`}>{TONE_LABEL[tone]}</span>}<span className={`check-status ${checked ? 'done' : ''}`}>{checked ? 'Validado' : item.status}</span><span className="checklist-chevron" aria-hidden="true">{open ? '−' : '+'}</span></button></div>{open && <div className="checklist-details checklist-evidence"><div className="checklist-proof"><div className="proof-block"><b>Batidas do dia</b><span className="num">{item.batidas.length ? item.batidas.join(' · ') : 'não informado'}</span></div><div className="proof-block"><b>Horário padrão</b><span className="num">{item.padraoHorarios.length ? item.padraoHorarios.join(' · ') : 'não encontrado'}</span></div></div><div className="evidence-summary"><span>Padrão: {item.padraoCadastradoMin != null ? formatMinutes(item.padraoCadastradoMin) : 'não encontrado'}</span><span>HE calculada: {formatMinutes(item.totalHE || 0)}</span><span>Dentro: {item.heDentroPadraoMin == null ? '—' : formatMinutes(item.heDentroPadraoMin)}</span><span>Fora: {item.heAcimaPadraoMin == null ? '—' : formatMinutes(item.heAcimaPadraoMin)}</span>{item.extraCandidataMin > 0 && <span>HE candidata: {formatMinutes(item.extraCandidataMin)}</span>}<span>Rastreador: {item.rastreadorStatus || 'não informado'}</span><span>{item.interjornadaProblema ? 'Interjornada: conferir' : 'Interjornada: ok'}</span><span>{item.intervaloObrigatorioAusente ? 'Intervalo de 1h não encontrado' : item.intervaloMenorUmaHora ? 'Intervalo menor que 1h' : 'Intervalos: ok'}</span></div>{item.extraAuditoriaStatus !== 'sem-extra' && <div className="pattern-alert">Auditoria da extra: {item.extraAuditoriaDetalhe || item.extraAuditoriaStatus}</div>}{item.detalhe && <div className="tracker-detail">{item.detalhe}</div>}{item.padraoSuspeito && <div className="pattern-alert">Possível padrão cadastrado incorreto: o realizado se repete acima do padrão há pelo menos 5 dias.</div>}{(item.evidenciaRastreador || []).map((evidence, index) => <div className={`evidence-row evidence-${evidence.status}`} key={`${item.id}-${index}`}><span>{evidence.horario || 'Trecho extra'}</span><span>{evidenceText(evidence)}</span><span>{evidence.diferencaMin == null ? '—' : `${evidence.diferencaMin} min de diferença`}</span></div>)}<label className="field">Justificativa / observação<input value={detail.justificativa || ''} onChange={event => updateDetail(item.id, 'justificativa', event.target.value)} placeholder="Justificativa / observação" /></label><label className="field">Causa<select value={detail.causa || ''} onChange={event => updateDetail(item.id, 'causa', event.target.value)}><option value="">Causa</option><option>Autorizado antecipadamente</option><option>Rastreador com defeito</option><option>Hábito de bater ponto errado</option><option>Ajuste de ponto</option></select></label><label className="field">Setor responsável<input value={detail.setor || item.setor} onChange={event => updateDetail(item.id, 'setor', event.target.value)} placeholder="Setor responsável" /></label><label className="field">HE corrigida<input value={detail.heCorrigida || ''} onChange={event => updateDetail(item.id, 'heCorrigida', event.target.value)} placeholder="Ex.: 00:30" /></label></div>}</div>; })}</div>
  </section>;
}
