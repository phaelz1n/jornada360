import { Search } from 'lucide-react';

/* Campo de busca com ícone e rótulo para leitor de tela. */
export function CampoBusca({
  valor,
  aoMudar,
  rotulo = 'Buscar colaborador',
  placeholder = 'Buscar colaborador…',
}: {
  valor: string;
  aoMudar: (v: string) => void;
  rotulo?: string;
  placeholder?: string;
}) {
  return (
    <div className="campo-busca">
      <Search size={14} aria-hidden />
      <input
        type="search"
        className="input"
        aria-label={rotulo}
        placeholder={placeholder}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
      />
    </div>
  );
}
