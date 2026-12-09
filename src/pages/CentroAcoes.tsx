/* Centro de Ações (Fase 2, Etapa 3) — fila operacional sobre a entidade Pendencia (Etapa 2). Não é
 * um segundo modelo de pendência: lê/ordena/filtra exatamente o que `pendenciaService` já expõe.
 * Resolução continua exclusiva do fluxo existente em /pendencias (RealPendenciasSection) — "Abrir"
 * aqui navega pra lá com `?abrir=<id>`, nunca duplica a edição de setor/causa/justificativa/done. */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useHEEngineData, type HEItemComputed } from '../engine/useHEEngineData';
import { useWorkspace } from '../workspace/WorkspaceContext';
import { useGravacao } from '../data/useRecurso';
import { FeedbackGravacao } from '../components/ui/EstadosAsync';
import { useAppState } from '../state/AppState';
import {
  atualizarPrioridade,
  estadoResolvido,
  idDaPendencia,
  ordenarPendencias,
  resumoPendencias,
  sincronizarPendencias,
} from '../services/pendenciaService';
import { calcularEstadoSla } from '../services/slaService';
import type { Pendencia, Prioridade } from '../domain/Pendencia';
import { PRIORIDADE_LABEL } from '../domain/Pendencia';
import { FilaAcoesTabela } from '../components/acoes/FilaAcoesTabela';
import { FiltrosAcoes, type FiltrosFila } from '../components/acoes/FiltrosAcoes';
import { ResumoAcoes } from '../components/acoes/ResumoAcoes';
import { AmbienteSemDados } from '../components/ui/Indicadores';

export default function CentroAcoes() {
  const { dias } = useHEEngineData();
  const { workspace, pendencias, gravar, recarregar, modo } = useWorkspace();
  const { registrarAuditoria, usuarioAtual } = useAppState();
  const gravacao = useGravacao();
  const navigate = useNavigate();

  /* Mesma materialização da Etapa 2 — garante que a entidade esteja em dia mesmo se a pessoa
   * chegar direto nesta tela sem nunca ter aberto /pendencias antes. `sincronizarPendencias` é
   * pura e devolve só o que mudou; sem esse filtro, abrir a tela regravaria a fila inteira. */
  useEffect(() => {
    if (dias.length === 0) return;
    const alteradas = sincronizarPendencias(workspace.id, dias, pendencias, workspace.employees);
    if (alteradas.length === 0) return;

    let cancelado = false;
    void (async () => {
      if (cancelado) return;
      try {
        await gravar(async (repo, ctx) => {
          for (const p of alteradas) {
            if (cancelado) return;
            await repo.salvarPendencia(ctx.empresaId, p);
          }
        });
      } catch (err) {
        console.warn('[CentroAcoes] Aviso ao sincronizar pendências:', err);
      }
    })();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reage à mudança nos dias, não a cada render
  }, [workspace.id, dias]);

  const todas = pendencias;
  const resumo = useMemo(() => resumoPendencias(todas), [todas]);

  /* Nome real do motorista via join com o motor pelo mesmo id determinístico (mesma técnica usada
   * pra Prioridade na Etapa 2) — `colaboradorId` da entidade é best-effort demais (fica null na
   * maioria dos casos, ver BUSINESS_RULES.md) pra exibir ou filtrar com confiança; o nome bruto que
   * o motor leu da planilha, esse sim é a mesma fonte que todas as outras telas já mostram. */
  const nomePorId = useMemo(() => {
    const m = new Map<string, string>();
    for (const dia of dias) {
      for (const item of dia.items) {
        m.set(idDaPendencia(workspace.id, dia.dateKey, item), item.motorista);
      }
    }
    return m;
  }, [dias, workspace.id]);

  /* Mesmo join da Etapa 2/3, mas guardando o item inteiro (não só o nome) — é o que
   * `priorizacaoService.recomendarPrioridade` precisa (reincidência do colaborador vem de `dias`). */
  const itemPorId = useMemo(() => {
    const m = new Map<string, HEItemComputed>();
    for (const dia of dias) {
      for (const item of dia.items) {
        m.set(idDaPendencia(workspace.id, dia.dateKey, item), item);
      }
    }
    return m;
  }, [dias, workspace.id]);

  const colaboradoresDisponiveis = useMemo(
    () => [...new Set(todas.map((p) => nomePorId.get(p.id)).filter((n): n is string => !!n))].sort(),
    [todas, nomePorId],
  );

  const feedback = <FeedbackGravacao estado={gravacao.estado} erro={gravacao.erro} aoRecarregar={() => void recarregar()} />;

  const [filtros, setFiltros] = useState<FiltrosFila>({ status: '', prioridade: '', colaborador: '', responsavel: '', de: '', ate: '' });
  const [mostrarResolvidas, setMostrarResolvidas] = useState(false);

  const filtradas = useMemo(() => {
    return todas.filter((p) => {
      if (filtros.status && p.status !== filtros.status) return false;
      if (filtros.prioridade && p.prioridade !== filtros.prioridade) return false;
      if (filtros.colaborador && nomePorId.get(p.id) !== filtros.colaborador) return false;
      if (filtros.responsavel && p.responsavelId !== filtros.responsavel) return false;
      if (filtros.de && p.data < filtros.de) return false;
      if (filtros.ate && p.data > filtros.ate) return false;
      return true;
    });
  }, [todas, filtros, nomePorId]);

  const abertas = useMemo(() => ordenarPendencias(filtradas.filter((p) => !estadoResolvido(p.status))), [filtradas]);
  const resolvidas = useMemo(() => ordenarPendencias(filtradas.filter((p) => estadoResolvido(p.status))), [filtradas]);

  /* Vencidas (Fase 2, Etapa 7) — sobre a lista COMPLETA (não filtrada), mesmo princípio dos outros
   * cards de resumo: número estável enquanto o usuário ajusta o filtro da fila abaixo. */
  const vencidas = useMemo(
    () => todas.filter((p) => calcularEstadoSla(p, workspace.rules.alertaAntecedenciaDias) === 'vencido').length,
    [todas, workspace.rules.alertaAntecedenciaDias],
  );

  /* Resolvidas que ainda não passaram por aprovação/reprovação — o gargalo mais fácil de esquecer,
   * porque elas somem da fila aberta mas o ciclo ainda não fechou. */
  const aguardandoRevisao = useMemo(() => todas.filter((p) => p.status === 'justificado').length, [todas]);

  function abrirNaFila(p: Pendencia) {
    navigate(`/pendencias?abrir=${encodeURIComponent(p.id)}`);
  }

  async function mudarPrioridadeInline(p: Pendencia, prioridade: Prioridade) {
    if (prioridade === p.prioridade) return;
    const ok = await gravacao.executar(() =>
      gravar((repo, ctx) => repo.salvarPendencia(ctx.empresaId, atualizarPrioridade(p, prioridade))),
    );
    if (ok === null) return;
    /* No modo conectado a trilha confiável já foi escrita pelo servidor, com o autor da sessão. */
    if (modo === 'local') registrarAuditoria({
      usuario: usuarioAtual,
      entidade: `Pendência ${p.id}`,
      acao: 'Atualização de prioridade (Centro de Ações)',
      valorAnterior: PRIORIDADE_LABEL[p.prioridade],
      valorNovo: PRIORIDADE_LABEL[prioridade],
      motivo: 'Ajuste manual de prioridade.',
    });
  }

  const propsFila = {
    nomePorId,
    itemPorId,
    dias,
    usuarios: workspace.users,
    recurrenceLimit: workspace.rules.recurrenceLimit,
    alertaAntecedenciaDias: workspace.rules.alertaAntecedenciaDias,
    aoMudarPrioridade: (p: Pendencia, pr: Prioridade) => void mudarPrioridadeInline(p, pr),
    aoAbrir: abrirNaFila,
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Centro de Ações</h1>
          <p className="page-subtitle">Acompanhe a fila da equipe: quem cuida de cada caso, o que venceu e o que espera revisão. Para resolver um caso, abra-o em Pendências.</p>
        </div>
        {feedback}
      </div>

      <ResumoAcoes
        abertas={resumo.abertas}
        criticas={resumo.criticas}
        altaPrioridade={resumo.altaPrioridade}
        vencidas={vencidas}
        aguardandoRevisao={aguardandoRevisao}
        resolvidas={resumo.resolvidas}
      />

      <FiltrosAcoes
        valores={filtros}
        aoMudar={(parcial) => setFiltros((f) => ({ ...f, ...parcial }))}
        colaboradores={colaboradoresDisponiveis}
        usuarios={workspace.users}
      />

      <div className="card card-pad section-gap">
        <div className="card-title">
          Fila aberta
          <span className="text-faint texto-sm">{abertas.length} caso(s)</span>
        </div>
        {/* Três estados distintos, de propósito: nada analisado ainda / analisado e sem problemas /
            existe caso mas o filtro escondeu. Colapsar os três num "0" faria uma empresa vazia
            parecer uma operação impecável. */}
        {abertas.length === 0 ? (
          dias.length === 0 ? (
            <AmbienteSemDados
              titulo="Nenhuma jornada foi analisada ainda"
              descricao="A fila de trabalho é montada a partir das ocorrências detectadas. Processe o primeiro dia para que os casos apareçam aqui."
            />
          ) : (
            <div className="empty-state">
              <Sparkles size={26} aria-hidden />
              <div className="empty-state__titulo">
                {todas.length === 0 ? 'Operação sem pendências no período' : 'Nada em aberto com estes filtros'}
              </div>
              <div className="mt-1">
                {todas.length === 0
                  ? `${dias.length} dia(s) analisado(s) e nenhuma jornada ficou fora do padrão configurado.`
                  : 'Ajuste os filtros acima para ver outros casos, ou marque "Resolvidas" para ver o que já foi tratado.'}
              </div>
            </div>
          )
        ) : (
          <FilaAcoesTabela {...propsFila} pendencias={abertas} />
        )}
      </div>

      <div className="card card-pad section-gap">
        <div className="card-title">
          <label className="check-rotulo">
            <input type="checkbox" checked={mostrarResolvidas} onChange={(e) => setMostrarResolvidas(e.target.checked)} />
            Resolvidas
          </label>
          <span className="text-faint texto-sm">{resolvidas.length} caso(s)</span>
        </div>
        {mostrarResolvidas && (
          resolvidas.length === 0 ? (
            <div className="empty-state">
              <Sparkles size={26} aria-hidden />
              <div>Nenhum caso resolvido com esse filtro ainda.</div>
            </div>
          ) : (
            <FilaAcoesTabela {...propsFila} pendencias={resolvidas} esmaecida />
          )
        )}
      </div>
    </>
  );
}
