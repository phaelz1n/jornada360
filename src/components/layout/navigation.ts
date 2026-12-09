/* Fonte única da navegação: Sidebar, barra inferior (celular) e títulos da Topbar leem daqui.
 * Mudar um rótulo ou mover uma tela de grupo é uma edição só, neste arquivo.
 *
 * Os papéis aqui só decidem o que o MENU oferece (Configurações fica para todos: quem só lê ainda pode consultar o cadastro). Quem autoriza de verdade é o servidor, que
 * verifica cada requisição — por isso uma rota não listada para o papel continua abrindo se a
 * pessoa digitar o endereço, e o servidor recusa o que ela não pode fazer. */
import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  Fingerprint,
  Timer,
  ClipboardCheck,
  Repeat2,
  Award,
  Inbox,
  ListChecks,
  Building2,
  CalendarRange,
  ShieldCheck,
  UploadCloud,
  Settings,
} from 'lucide-react';

export type PapelMenu = 'administrador' | 'rh' | 'gestor' | 'auditor' | 'colaborador';

export interface ItemNav {
  to: string;
  label: string;
  /* Rótulo curto para a barra inferior, onde cada destino tem ~70px de largura. */
  curto?: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  end?: boolean;
  countKey?: 'pendencias';
  /* Ausente = todos os papéis. */
  papeis?: PapelMenu[];
  /* Ordem na barra inferior; ausente = só aparece no "Mais". */
  barraInferior?: number;
}

export interface GrupoNav {
  id: string;
  titulo: string;
  itens: ItemNav[];
}

const LEITURA: PapelMenu[] = ['administrador', 'rh', 'gestor', 'auditor'];

export const GRUPOS_NAV: GrupoNav[] = [
  {
    id: 'hoje',
    titulo: 'Hoje',
    itens: [
      { to: '/', label: 'Dashboard Executivo', curto: 'Painel', icon: LayoutDashboard, end: true, barraInferior: 1 },
      { to: '/pendencias', label: 'Pendências', icon: Inbox, countKey: 'pendencias', barraInferior: 2 },
      { to: '/centro-de-acoes', label: 'Centro de Ações', curto: 'Ações', icon: ListChecks, papeis: LEITURA, barraInferior: 3 },
    ],
  },
  {
    id: 'operacao',
    titulo: 'Operação',
    itens: [
      { to: '/ponto', label: 'Controle de Ponto', curto: 'Ponto', icon: Fingerprint, barraInferior: 4 },
      { to: '/he1', label: 'Horas Extras HE1', icon: Timer, papeis: LEITURA },
      { to: '/motor-he', label: 'Assistente HE Diário', icon: ClipboardCheck, papeis: LEITURA },
    ],
  },
  {
    id: 'analise',
    titulo: 'Análise',
    itens: [
      { to: '/reincidencia', label: 'Ranking de Reincidência', icon: Repeat2, papeis: LEITURA },
      { to: '/score', label: 'Score do Colaborador', icon: Award },
      { to: '/setores', label: 'Análise por Setor', icon: Building2, papeis: LEITURA },
      { to: '/relatorios', label: 'Relatórios', icon: CalendarRange, papeis: LEITURA },
    ],
  },
  {
    id: 'gestao',
    titulo: 'Gestão',
    itens: [
      { to: '/auditoria', label: 'Auditoria', icon: ShieldCheck, papeis: LEITURA },
      { to: '/importar', label: 'Importar Dados', icon: UploadCloud, papeis: ['administrador', 'rh', 'gestor'] },
      { to: '/configuracoes', label: 'Configurações', icon: Settings },
    ],
  },
];

const TODOS_ITENS: ItemNav[] = GRUPOS_NAV.flatMap((g) => g.itens);

/* Títulos de rota para a Topbar — derivados da mesma lista, então nunca divergem do menu. */
export function tituloDaRota(pathname: string): string {
  return TODOS_ITENS.find((i) => i.to === pathname)?.label ?? 'Jornada360';
}

/* Papel vazio (modo local/demonstração sem sessão) vê tudo: quem apresenta precisa de todo o menu. */
function podeVer(item: ItemNav, papel: string): boolean {
  if (!item.papeis || papel === '') return true;
  return item.papeis.includes(papel as PapelMenu);
}

export function gruposParaPapel(papel: string): GrupoNav[] {
  return GRUPOS_NAV.map((g) => ({ ...g, itens: g.itens.filter((i) => podeVer(i, papel)) })).filter((g) => g.itens.length > 0);
}

/* Barra inferior: até 4 destinos fixos; o resto vai para "Mais". */
export function itensBarraInferior(papel: string): ItemNav[] {
  return TODOS_ITENS.filter((i) => i.barraInferior !== undefined && podeVer(i, papel))
    .sort((a, b) => (a.barraInferior ?? 0) - (b.barraInferior ?? 0))
    .slice(0, 4);
}

export function itensDoMais(papel: string): GrupoNav[] {
  const fixos = new Set(itensBarraInferior(papel).map((i) => i.to));
  return gruposParaPapel(papel)
    .map((g) => ({ ...g, itens: g.itens.filter((i) => !fixos.has(i.to)) }))
    .filter((g) => g.itens.length > 0);
}
