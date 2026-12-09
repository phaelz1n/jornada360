/* Cores e estilos dos gráficos (recharts) num lugar só.
 *
 * Os valores são variáveis CSS (definidas em tokens.css), então os gráficos acompanham o tema
 * claro/escuro sem precisar re-renderizar com outras cores. */
import type { CSSProperties } from 'react';

export const chartTheme = {
  grid: 'var(--chart-grid)',
  tick: 'var(--chart-tick)',
  /* Série principal (hora extra) e série de alerta (divergências). */
  serieHe: 'var(--chart-1)',
  serieAlerta: 'var(--chart-2)',
  ok: 'var(--chart-3)',
  danger: 'var(--chart-4)',
} as const;

export const chartTooltipStyle: CSSProperties = {
  borderRadius: 8,
  border: '1px solid var(--color-border)',
  background: 'var(--color-surface)',
  color: 'var(--color-text)',
  fontSize: 12.5,
  boxShadow: 'var(--shadow-md)',
};

export const chartTick = { fontSize: 12, fill: chartTheme.tick } as const;
