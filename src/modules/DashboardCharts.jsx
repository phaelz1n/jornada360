const fmt = min => `${Math.floor((min || 0) / 60)}h${String((min || 0) % 60).padStart(2, '0')}`;
const dayLabel = dateKey => dateKey === 'sem-data' ? 'Sem data' : dateKey.slice(5).split('-').reverse().join('/');
const pct = (value, max, min = 3) => `${Math.max(min, max ? value / max * 100 : 0)}%`;

function EmptyChart({ children = 'Sem dados suficientes para este gráfico.' }) {
  return <div className="dashboard-chart-empty">{children}</div>;
}

export function DashboardCharts({ analytics }) {
  const daily = analytics?.dailySeries || [];
  const buckets = analytics?.bucketComposition || { he1min: 0, he2min: 0, he3min: 0, semPadraoMin: 0, totalHEmin: 0 };
  const drivers = (analytics?.driverDistribution || []).slice(0, 8);
  const sectors = (analytics?.sectorComparison || []).slice(0, 6);
  const maxDaily = Math.max(...daily.map(row => Math.max(row.totalHEmin, row.metaMin)), 1);
  const maxDriver = Math.max(...drivers.map(row => row.totalHEmin), 1);
  const maxSector = Math.max(...sectors.map(row => row.totalHEmin), 1);
  const total = buckets.totalHEmin || 1;
  const a1 = buckets.he1min / total * 360;
  const a2 = (buckets.he1min + buckets.he2min) / total * 360;
  return <div className="dashboard-charts">
    <article className="dashboard-chart dashboard-chart-wide card">
      <div className="dashboard-chart-heading"><div><h3>Evolução diária</h3><p>Hora extra realizada comparada com a meta de cada dia.</p></div><span className="num">{fmt(buckets.totalHEmin)} no total</span></div>
      {daily.length ? <>
        <div className="dashboard-line-chart" role="img" aria-label={`Evolução diária da hora extra e da meta em ${daily.length} dias`}>{daily.map(row => <div className="dashboard-line-column" key={row.dateKey}><div className="dashboard-line-values"><i title={`HE ${fmt(row.totalHEmin)}`} style={{ height: pct(row.totalHEmin, maxDaily, 3) }} /><em title={`Meta ${fmt(row.metaMin)}`} style={{ height: pct(row.metaMin, maxDaily, 3) }} /></div><small className="num">{dayLabel(row.dateKey)}</small><span className="num">{fmt(row.totalHEmin)}</span></div>)}</div>
        <table className="sr-only"><caption>Hora extra e meta por dia</caption><thead><tr><th>Dia</th><th>HE realizada</th><th>Meta</th></tr></thead><tbody>{daily.map(row => <tr key={row.dateKey}><td>{dayLabel(row.dateKey)}</td><td>{fmt(row.totalHEmin)}</td><td>{fmt(row.metaMin)}</td></tr>)}</tbody></table>
      </> : <EmptyChart />}
      <div className="dashboard-legend"><span><i className="legend-he" /> HE realizada</span><span><i className="legend-meta" /> Meta</span></div>
    </article>
    <article className="dashboard-chart card">
      <div className="dashboard-chart-heading"><div><h3>Composição das extras</h3><p>Como o volume se divide entre HE.1, HE.2 e HE.3.</p></div><span className="num">{fmt(buckets.totalHEmin)}</span></div>
      {buckets.totalHEmin ? <div className="dashboard-donut-wrap"><div className="dashboard-donut" role="img" aria-label={`HE.1 ${fmt(buckets.he1min)}, HE.2 ${fmt(buckets.he2min)}, HE.3 ${fmt(buckets.he3min)}`} style={{ background: `conic-gradient(var(--data-1) 0 ${a1}deg, var(--data-2) ${a1}deg ${a2}deg, var(--data-3) ${a2}deg 360deg)` }}><strong className="num">{fmt(buckets.totalHEmin)}</strong></div><div className="dashboard-legend dashboard-legend-stack"><span><i className="legend-he1" />HE.1: <b className="num">{fmt(buckets.he1min)}</b></span><span><i className="legend-he2" />HE.2: <b className="num">{fmt(buckets.he2min)}</b></span><span><i className="legend-he3" />HE.3: <b className="num">{fmt(buckets.he3min)}</b></span>{buckets.semPadraoMin > 0 && <span><i className="legend-sem" />Sem padrão: <b className="num">{fmt(buckets.semPadraoMin)}</b></span>}</div></div> : <EmptyChart />}
    </article>
    <article className="dashboard-chart card">
      <div className="dashboard-chart-heading"><div><h3>Concentração por motorista</h3><p>Quem acumula mais hora extra no período.</p></div></div>
      {drivers.length ? <div className="dashboard-horizontal-bars">{drivers.map(row => <div className="dashboard-hbar" key={row.motorista}><span title={row.motorista}>{row.motorista}</span><i><em style={{ width: pct(row.totalHEmin, maxDriver) }} /></i><strong className="num">{fmt(row.totalHEmin)}</strong></div>)}</div> : <EmptyChart />}
    </article>
    <article className="dashboard-chart dashboard-chart-wide card">
      <div className="dashboard-chart-heading"><div><h3>Hora extra por setor</h3><p>HE.1 + HE.2 + HE.3 por setor, com o trecho acima do padrão.</p></div></div>
      {sectors.length ? <div className="dashboard-sector-bars">{sectors.map(row => <div className="dashboard-sector-row" key={row.setor}><span>{row.setor}</span><div><i style={{ width: pct(row.totalHEmin, maxSector) }} /><small className="num">{fmt(row.totalHEmin)} · acima do padrão {fmt(row.acimaPadraoMin)}</small></div></div>)}</div> : <EmptyChart />}
    </article>
  </div>;
}
