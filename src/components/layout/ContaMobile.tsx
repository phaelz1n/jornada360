import { useState, type ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import { Modal } from '../ui/Modal';

/* Menu de conta do celular. Na Topbar, os controles de empresa e sessão ficam escondidos abaixo de
 * 900px; este botão abre o mesmo conjunto numa folha. Quem decide o que entra é a Topbar (children),
 * para que haja uma só definição de cada controle. */
export function ContaMobile({ nome, children }: { nome: string; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-sm topbar-conta-botao" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto(true)}>
        <UserRound size={15} aria-hidden />
        <span>{nome}</span>
      </button>
      {aberto && (
        <Modal title="Conta e empresa" onClose={() => setAberto(false)} className="modal--sheet">
          <div className="conta-sheet">{children}</div>
        </Modal>
      )}
    </>
  );
}
