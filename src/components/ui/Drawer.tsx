import { useId, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useDialogA11y } from './useDialogA11y';

/* Painel lateral acessível para tratar um item sem sair da lista. Mesmo contrato de acessibilidade
 * do Modal (role=dialog, foco preso, Esc, foco devolvido). Diferença importante: com `sujo`
 * verdadeiro (a pessoa digitou algo), fechar por clique fora, Esc ou X pede confirmação em vez de
 * descartar o texto em silêncio. */
export function Drawer({
  title,
  subtitle,
  onClose,
  children,
  footer,
  sujo = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  sujo?: boolean;
}) {
  const tituloId = useId();
  const [confirmando, setConfirmando] = useState(false);

  function tentarFechar() {
    if (sujo) setConfirmando(true);
    else onClose();
  }

  const { dialogRef, aoTeclar } = useDialogA11y(tentarFechar, '.drawer-body');

  return (
    <div className="drawer-overlay" onClick={tentarFechar}>
      <div
        ref={dialogRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={aoTeclar}
      >
        <div className="drawer-header">
          <div>
            <h2 id={tituloId} className="drawer-title">{title}</h2>
            {subtitle && <div className="modal-subtitle text-muted">{subtitle}</div>}
          </div>
          <button type="button" className="btn btn-sm" onClick={tentarFechar} aria-label="Fechar">
            <X size={14} aria-hidden />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {confirmando && (
          <div className="drawer-descartar" role="alertdialog" aria-label="Descartar alterações">
            <span>Você digitou alterações que ainda não foram salvas. Descartar?</span>
            <span className="inline">
              <button type="button" className="btn btn-sm" onClick={() => setConfirmando(false)} autoFocus>
                Continuar editando
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={onClose}>
                Descartar
              </button>
            </span>
          </div>
        )}
        {footer && <div className="drawer-footer">{footer}</div>}
      </div>
    </div>
  );
}
