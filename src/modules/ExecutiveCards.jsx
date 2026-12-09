const fmt = min => `${Math.floor((min || 0) / 60)}h${String((min || 0) % 60).padStart(2, '0')}`;
const dateBr = value => String(value || '').split('-').reverse().join('/');

function Stat({ value, label, tone = '', bucket = '', selectedBucket, onSelectBucket }) {
  const clickable = Boolean(bucket);
  const body = <><strong className="num">{value}</strong><small>{label}{clickable ? ' · ver quem' : ''}</small></>;
  if (!clickable) return <div className={`stat ${tone}`}>{body}</div>;
  return <button type="button" className={`stat stat-button ${tone} ${selectedBucket === bucket ? 'selected' : ''}`} aria-expanded={selectedBucket === bucket} onClick={() => onSelectBucket?.(selectedBucket === bucket ? '' : bucket)}>{body}</button>;
}

export function ExecutiveCards({ summary = {}, delta = 0, faltas = 0, selectedBucket = '', onSelectBucket, bucketDetails = [] }) {
  const hasDelta = delta != null;
  const deltaTone = !hasDelta ? '' : delta > 0 ? 'negative' : 'positive';
  const shared = { selectedBucket, onSelectBucket };
  return <section className="kpis" aria-label="Indicadores do período">
    <div className="kpi-hero">
      <article className="kpi card kpi-main"><small>Horas extras no período</small><strong className="num">{fmt(summary.totalHEmin)}</strong><span className="kpi-sub">{summary.motoristasComHE || 0} motoristas com extras · {summary.registros || 0} registros</span></article>
      <article className="kpi card"><small>Meta do período</small><strong className="num">{fmt(summary.metaPeriodoMin || 0)}</strong><span className="kpi-sub">média do padrão cadastrado</span></article>
      <article className={`kpi card ${deltaTone}`}><small>Variação vs ciclo anterior</small><strong className="num">{hasDelta ? `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${fmt(Math.abs(delta))}` : '—'}</strong><span className="kpi-sub">{hasDelta ? (delta > 0 ? 'aumento' : delta < 0 ? 'redução' : 'sem variação') : 'sem ciclo anterior para comparar'}</span></article>
    </div>
    <div className="stat-groups">
      <div className="stat-group card"><h3>Por tipo de hora extra</h3><div className="stat-row">
        <Stat value={fmt(summary.he1min || 0)} label="HE.1" {...shared} />
        <Stat value={fmt(summary.he2min || 0)} label="HE.2" bucket="he2min" {...shared} />
        <Stat value={fmt(summary.he3min || 0)} label="HE.3" bucket="he3min" {...shared} />
      </div></div>
      <div className="stat-group card"><h3>Frente ao padrão cadastrado</h3><div className="stat-row">
        <Stat value={fmt(summary.heDentroPadraoMin || 0)} label="dentro do padrão" tone="positive" {...shared} />
        <Stat value={fmt(summary.foraPadraoAuditoriaMin ?? summary.heAcimaPadraoMin ?? 0)} label="fora do padrão" tone="negative" {...shared} />
        <Stat value={fmt(summary.semPadraoMin || 0)} label="sem padrão cadastrado" {...shared} />
      </div></div>
      <div className="stat-group card"><h3>Jornada e ausências</h3><div className="stat-row">
        <Stat value={summary.interjornada || 0} label="interjornadas" {...shared} />
        <Stat value={summary.intrajornada || 0} label="intrajornadas" {...shared} />
        <Stat value={faltas} label="faltas, atestados e horas faltantes" {...shared} />
      </div></div>
    </div>
    {selectedBucket && <div className="bucket-details card" role="region" aria-label="Detalhamento">
      <h3>Quem tem {selectedBucket === 'he2min' ? 'HE.2' : 'HE.3'} no período</h3>
      <ul>{bucketDetails.map(item => <li key={`${item.motorista}-${item.dateKey}`}><span>{item.motorista}{item.dateKey ? <small className="num"> · {dateBr(item.dateKey)}</small> : null}</span><strong className="num">{fmt(item.minutos)}</strong></li>)}</ul>
      {!bucketDetails.length && <p className="muted">Nenhum registro encontrado.</p>}
    </div>}
  </section>;
}

export function ExecutiveEvents({ events = [] }) {
  const recent = events.slice(-8).reverse();
  return <section className="card dash-card" aria-labelledby="events-title"><h3 id="events-title">Ocorrências lançadas</h3>
    {recent.length ? <ul className="plain-list">{recent.map(event => <li key={event.id || `${event.dataKey}-${event.motorista}`}><span><strong>{event.motorista}</strong><small className="num"> · {dateBr(event.dataKey)}</small></span><span className="badge badge-info">{event.tipo}{event.minutos ? ` · ${fmt(event.minutos)}` : ''}</span></li>)}</ul> : <p className="muted">Nenhuma ocorrência lançada neste período.</p>}
  </section>;
}
