import { useId, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useDialogA11y } from './useDialogA11y';

/* Diálogo acessível: role=dialog + aria-modal, título associado, Esc fecha, o foco fica preso
 * dentro enquanto aberto e volta ao elemento que abriu o diálogo quando ele fecha. */
export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  className,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const tituloId = useId();
  const { dialogRef, aoTeclar } = useDialogA11y(onClose, '.modal-body');

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className={className ? `modal ${className}` : 'modal'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={aoTeclar}
      >
        <div className="modal-header">
          <div>
            <h2 id={tituloId} className="modal-title">
              {title}
            </h2>
            {subtitle && <div className="modal-subtitle text-muted">{subtitle}</div>}
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Fechar">
            <X size={14} aria-hidden />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
