import { useCallback, useState } from 'react';

export type Tema = 'claro' | 'escuro';
const CHAVE = 'jornada360:tema';

/* Lê a escolha salva. Sem escolha, o padrão é o claro (identidade do produto); não seguimos o
 * tema do sistema operacional de propósito, para a primeira impressão ser sempre a mesma. */
export function temaSalvo(): Tema {
  try {
    return localStorage.getItem(CHAVE) === 'escuro' ? 'escuro' : 'claro';
  } catch {
    return 'claro';
  }
}

export function aplicarTema(tema: Tema) {
  if (tema === 'escuro') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
}

export function useTema() {
  const [tema, setTemaEstado] = useState<Tema>(temaSalvo);
  const setTema = useCallback((novo: Tema) => {
    setTemaEstado(novo);
    aplicarTema(novo);
    try {
      localStorage.setItem(CHAVE, novo);
    } catch {
      /* Sem armazenamento (modo privado): o tema vale só nesta visita. */
    }
  }, []);
  return { tema, setTema };
}
