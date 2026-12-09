import { PRIORIDADE_LABEL, STATUS_PENDENCIA_LABEL, type Prioridade, type StatusPendencia } from '../../domain/Pendencia';
import { FiltrosRecolhiveis } from '../ui/FiltrosRecolhiveis';

export interface FiltrosFila {
  status: StatusPendencia | '';
  prioridade: Prioridade | '';
  colaborador: string;
  responsavel: string;
  de: string;
  ate: string;
}

const PRIORIDADES: Prioridade[] = ['critica', 'alta', 'media', 'baixa'];
/* 'normal' fica de fora do filtro de propósito: uma Pendencia nunca é criada com esse status (a
 * sincronização pula casos 'dentro do padrão' — não há o que rastrear), então oferecer esse filtro
 * seria uma opção que nunca traz resultado. */
const STATUS_FILTRAVEIS: StatusPendencia[] = ['divergencia', 'atencao', 'pendente', 'justificado', 'aprovado', 'reprovado'];

export function FiltrosAcoes({
  valores,
  aoMudar,
  colaboradores,
  usuarios,
}: {
  valores: FiltrosFila;
  aoMudar: (parcial: Partial<FiltrosFila>) => void;
  colaboradores: string[];
  usuarios: { id: string; nome: string }[];
}) {
  const ativos = Object.values(valores).filter(Boolean).length;
  return (
    <div className="card card-pad section-gap">
      <FiltrosRecolhiveis ativos={ativos} rotulo="Filtrar a fila">
        <select className="select" aria-label="Status" value={valores.status} onChange={(e) => aoMudar({ status: e.target.value as StatusPendencia | '' })}>
          <option value="">Status: todos</option>
          {STATUS_FILTRAVEIS.map((s) => (
            <option key={s} value={s}>{STATUS_PENDENCIA_LABEL[s]}</option>
          ))}
        </select>
        <select className="select" aria-label="Prioridade" value={valores.prioridade} onChange={(e) => aoMudar({ prioridade: e.target.value as Prioridade | '' })}>
          <option value="">Prioridade: todas</option>
          {PRIORIDADES.map((p) => (
            <option key={p} value={p}>{PRIORIDADE_LABEL[p]}</option>
          ))}
        </select>
        <select className="select" aria-label="Colaborador" value={valores.colaborador} onChange={(e) => aoMudar({ colaborador: e.target.value })} disabled={colaboradores.length === 0}>
          <option value="">Colaborador: todos</option>
          {colaboradores.map((nome) => (
            <option key={nome} value={nome}>{nome}</option>
          ))}
        </select>
        <select className="select" aria-label="Responsável" value={valores.responsavel} onChange={(e) => aoMudar({ responsavel: e.target.value })} disabled={usuarios.length === 0}>
          <option value="">Responsável: todos</option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>{u.nome}</option>
          ))}
        </select>
        <label className="filtros__campo">
          de
          <input type="date" className="input" value={valores.de} onChange={(e) => aoMudar({ de: e.target.value })} />
        </label>
        <label className="filtros__campo">
          até
          <input type="date" className="input" value={valores.ate} onChange={(e) => aoMudar({ ate: e.target.value })} />
        </label>
      </FiltrosRecolhiveis>
    </div>
  );
}
