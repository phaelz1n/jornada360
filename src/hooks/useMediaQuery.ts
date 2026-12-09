import { useSyncExternalStore } from 'react';

/* Observa uma media query. Onde matchMedia não existe (testes em jsdom), responde false —
 * ou seja, "desktop" — para que o comportamento padrão seja o layout largo. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (aviso) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const mq = window.matchMedia(query);
      mq.addEventListener('change', aviso);
      return () => mq.removeEventListener('change', aviso);
    },
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}

export const MEDIA_CELULAR = '(max-width: 900px)';
