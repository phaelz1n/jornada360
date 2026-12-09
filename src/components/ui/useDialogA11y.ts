import { useEffect, useRef, type KeyboardEvent } from 'react';

const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* Comportamento acessível comum a Modal e Drawer: foco inicial dentro, foco preso enquanto
 * aberto, Esc fecha e o foco volta a quem abriu. `corpoSelector` diz onde procurar o primeiro
 * campo (o cabeçalho tem só o botão de fechar). */
export function useDialogA11y(onClose: () => void, corpoSelector: string) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (dialog && !dialog.contains(document.activeElement)) {
      const primeiro = dialog.querySelector(corpoSelector)?.querySelector<HTMLElement>(FOCAVEIS);
      (primeiro ?? dialog).focus();
    }
    return () => {
      if (anterior && document.contains(anterior)) anterior.focus();
    };
  }, [corpoSelector]);

  function aoTeclar(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const itens = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCAVEIS));
    if (itens.length === 0) {
      e.preventDefault();
      return;
    }
    const primeiro = itens[0];
    const ultimo = itens[itens.length - 1];
    const ativo = document.activeElement;
    if (e.shiftKey && (ativo === primeiro || ativo === dialogRef.current)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && ativo === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  return { dialogRef, aoTeclar };
}
