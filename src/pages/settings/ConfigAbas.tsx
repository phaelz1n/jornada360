import { useRef } from 'react';

export interface AbaConfig {
  id: string;
  label: string;
}
export interface GrupoAbas {
  titulo: string;
  abas: AbaConfig[];
}

/* Abas de Configurações. Desktop: tablist (setas, Home/End) com os grupos lado a lado. Celular:
 * um select agrupado, em vez de dez botões em linha. O estado vive na URL (?aba=), quem usa
 * decide como gravar. */
export function ConfigAbas({
  grupos,
  ativa,
  aoEscolher,
  idPainel,
}: {
  grupos: GrupoAbas[];
  ativa: string;
  aoEscolher: (id: string) => void;
  idPainel: string;
}) {
  const todas = grupos.flatMap((g) => g.abas);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function aoTeclar(e: React.KeyboardEvent) {
    const i = todas.findIndex((a) => a.id === ativa);
    let destino = -1;
    if (e.key === 'ArrowRight') destino = (i + 1) % todas.length;
    else if (e.key === 'ArrowLeft') destino = (i - 1 + todas.length) % todas.length;
    else if (e.key === 'Home') destino = 0;
    else if (e.key === 'End') destino = todas.length - 1;
    if (destino < 0) return;
    e.preventDefault();
    aoEscolher(todas[destino].id);
    refs.current[todas[destino].id]?.focus();
  }

  return (
    <div className="config-abas section-gap">
      <div className="config-abas__celular">
        <label htmlFor="config-secao" className="kpi-label campo-rotulo">Seção</label>
        <select id="config-secao" className="select campo-cheio" value={ativa} onChange={(e) => aoEscolher(e.target.value)}>
          {grupos.map((g) => (
            <optgroup key={g.titulo} label={g.titulo}>
              {g.abas.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="config-abas__lista" role="tablist" aria-label="Seções de configuração" onKeyDown={aoTeclar}>
        {grupos.map((g) => (
          <div key={g.titulo} className="config-abas__grupo" role="presentation">
            <span className="config-abas__titulo" aria-hidden>{g.titulo}</span>
            <div className="config-abas__itens" role="presentation">
              {g.abas.map((a) => (
                <button
                  key={a.id}
                  ref={(el) => { refs.current[a.id] = el; }}
                  type="button"
                  role="tab"
                  id={`aba-${a.id}`}
                  aria-selected={ativa === a.id}
                  aria-controls={idPainel}
                  tabIndex={ativa === a.id ? 0 : -1}
                  className="config-aba"
                  onClick={() => aoEscolher(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
