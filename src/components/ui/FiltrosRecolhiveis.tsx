import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';

/* Barra de filtros: aberta no desktop, recolhida atrás de um botão no celular. `ativos` mostra
 * quantos filtros estão aplicados para que o recorte não fique escondido. */
export function FiltrosRecolhiveis({ children, ativos = 0, rotulo = 'Filtros' }: { children: ReactNode; ativos?: number; rotulo?: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="filtros" data-aberto={aberto}>
      <button
        type="button"
        className="btn filtros__alternar"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        <span className="inline">
          <SlidersHorizontal size={14} aria-hidden /> {rotulo}
          {ativos > 0 && <span className="badge badge-blue">{ativos} ativo(s)</span>}
        </span>
        {aberto ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
      </button>
      <div className="filtros__corpo">{children}</div>
    </div>
  );
}
