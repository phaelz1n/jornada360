import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';

/* Cabeçalho de coluna ordenável: botão de verdade (teclado) e aria-sort na célula. */
export function ThOrdenavel({
  ativa,
  direcao,
  aoOrdenar,
  children,
}: {
  ativa: boolean;
  direcao: 'asc' | 'desc';
  aoOrdenar: () => void;
  children: ReactNode;
}) {
  const Icone = !ativa ? ArrowUpDown : direcao === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th aria-sort={!ativa ? 'none' : direcao === 'asc' ? 'ascending' : 'descending'}>
      <button type="button" className="th-ordenar" onClick={aoOrdenar}>
        {children} <Icone size={11} aria-hidden />
      </button>
    </th>
  );
}
