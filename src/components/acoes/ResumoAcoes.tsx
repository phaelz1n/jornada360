/* Os cards são sempre sobre a empresa inteira, não sobre o filtro da fila: respondem "como está a
 * operação", enquanto os filtros servem para trabalhar um recorte. */
export function ResumoAcoes({
  abertas,
  criticas,
  altaPrioridade,
  vencidas,
  aguardandoRevisao,
  resolvidas,
}: {
  abertas: number;
  criticas: number;
  altaPrioridade: number;
  vencidas: number;
  aguardandoRevisao: number;
  resolvidas: number;
}) {
  return (
    <div className="kpi-grid section-gap">
      <div className="kpi-card">
        <div className="kpi-label">Abertas</div>
        <div className="kpi-value">{abertas}</div>
        <div className="kpi-foot">aguardando decisão</div>
      </div>
      <div className={`kpi-card${criticas ? ' accent-red' : ''}`}>
        <div className="kpi-label">Críticas</div>
        <div className="kpi-value">{criticas}</div>
        <div className="kpi-foot">prioridade crítica, em aberto</div>
      </div>
      <div className="kpi-card">
        <div className="kpi-label">Alta prioridade</div>
        <div className="kpi-value">{altaPrioridade}</div>
        <div className="kpi-foot">prioridade alta, em aberto</div>
      </div>
      <div className={`kpi-card${vencidas ? ' accent-red' : ''}`}>
        <div className="kpi-label">Prazo vencido</div>
        <div className="kpi-value">{vencidas}</div>
        <div className="kpi-foot">prazo passou e segue aberta</div>
      </div>
      <div className={`kpi-card${aguardandoRevisao ? ' accent-orange' : ''}`}>
        <div className="kpi-label">Aguardando revisão</div>
        <div className="kpi-value">{aguardandoRevisao}</div>
        <div className="kpi-foot">resolvidas, sem aprovação</div>
      </div>
      <div className="kpi-card">
        <div className="kpi-label">Resolvidas</div>
        <div className="kpi-value">{resolvidas}</div>
        <div className="kpi-foot">total já tratado</div>
      </div>
    </div>
  );
}
