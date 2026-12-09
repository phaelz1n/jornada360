import { Moon, Sun } from 'lucide-react';
import { useTema, type Tema } from '../../hooks/useTema';

/* Escolha simples entre claro e escuro, lembrada neste navegador. */
export function SeletorTema() {
  const { tema, setTema } = useTema();
  return (
    <label className="seletor-tema">
      {tema === 'escuro' ? <Moon size={13} aria-hidden /> : <Sun size={13} aria-hidden />}
      <span className="sr-only">Tema da tela</span>
      <select className="select" value={tema} onChange={(e) => setTema(e.target.value as Tema)} aria-label="Tema da tela">
        <option value="claro">Tema claro</option>
        <option value="escuro">Tema escuro</option>
      </select>
    </label>
  );
}
