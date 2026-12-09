import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Sparkles } from 'lucide-react';
import { useHEEngineData } from '../../engine/useHEEngineData';
import { dkToLabel, minToStrSigned } from '../../engine/heEngineCore';
import { listarPendencias, type CasoPendente } from '../../services/pendingClassificationService';
import {
  atualizarPrazo,
  atualizarPrioridade,
  atualizarResponsavel,
  idDaPendencia,
  reabrirRevisao,
  sincronizarPendencias,
  sugerirPrazo,
} from '../../services/pendenciaService';
import { explicarPendencia } from '../../services/pendingExplanationService';
import { recomendarPrioridade } from '../../services/priorizacaoService';
import { calcularEstadoSla } from '../../services/slaService';
import { AmbienteSemDados } from '../ui/Indicadores';
import { useAppState } from '../../state/AppState';
import { useWorkspace } from '../../workspace/WorkspaceContext';
import { calcularHoraExtra } from '../../services/overtimeService';
import { PRIORIDADE_LABEL, type Pendencia, type Prioridade } from '../../domain/Pendencia';
import { PendenciasTabela } from '../pendencias/PendenciasTabela';
import { PendenciaDrawer } from '../pendencias/PendenciaDrawer';
import { FeedbackGravacao } from '../ui/EstadosAsync';
import { useGravacao } from '../../data/useRecurso';

type Caso = CasoPendente;

export function RealPendenciasSection() {
  const { dias, refresh, marcarCampo } = useHEEngineData();
  const { registrarAuditoria, usuarioAtual } = useAppState();
  const { workspace, pendencias, gravar, recarregar, modo, pode } = useWorkspace();
  const gravacao = useGravacao();

  /* Os setores vem do cadastro ja carregado — nao ha uma segunda lista para manter em dia. */
  const setorOpts = useMemo(
    () => Array.from(new Set(workspace.departments.map((d) => d.nome.trim()).filter(Boolean))),
    [workspace.departments],
  );

  const podeTratar = pode('pendencia:tratar');
  const podeRevisar = pode('pendencia:revisar');
  const [mostrarResolvidas, setMostrarResolvidas] = useState(false);
  const [selecionado, setSelecionado] = useState<Caso | null>(null);
  const [rascunho, setRascunho] = useState<{ setor: string; causa: string; justificativa: string }>({
    setor: '',
    causa: '',
    justificativa: '',
  });

  const casos = useMemo(() => listarPendencias(dias, mostrarResolvidas), [dias, mostrarResolvidas]);

  /* Materializa a entidade Pendencia (Fase 2, Etapa 2) a partir dos casos do motor sempre que
   * `dias` muda — não a cada render. Não gera entrada de auditoria própria: reaproveita as que
   * `salvar()`/`marcarResolvido()` já registram, já que são elas que disparam a mudança em `dias`
   * (via marcarCampo → notifySync → refresh do hook) que este efeito está observando. */
  const pendenciaPorId = useMemo(() => new Map(pendencias.map((p) => [p.id, p])), [pendencias]);

  /* Materializa a entidade Pendencia a partir dos casos do motor sempre que `dias` muda — nunca a
   * cada render. `sincronizarPendencias` e puro e devolve SO o que precisa ser gravado; sem esse
   * filtro, abrir a tela reenviaria ao servidor centenas de pendencias identicas as que ja estao la.
   *
   * A gravacao e sequencial de proposito: um `Promise.all` de dezenas de requisicoes dispararia
   * tudo de uma vez contra o servidor logo na abertura da tela. */
  useEffect(() => {
    if (dias.length === 0) return;
    const alteradas = sincronizarPendencias(workspace.id, dias, pendencias, workspace.employees);
    if (alteradas.length === 0) return;

    let cancelado = false;
    void (async () => {
      for (const p of alteradas) {
        if (cancelado) return;
        try {
          await gravar((repo, ctx) => repo.salvarPendencia(ctx.empresaId, p));
        } catch {
          /* Falha ao materializar uma pendencia nao pode travar a tela: o restante continua, e a
           * proxima sincronizacao tenta de novo. O que a pessoa ve e a fila que o servidor tem. */
          return;
        }
      }
    })();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reage a mudanca nos dias, nao a cada render
  }, [workspace.id, dias]);

  /* Deep-link do Centro de Ações (Fase 2, Etapa 3): "/pendencias?abrir=<id>" auto-abre o caso.
   * Busca INCLUINDO resolvidas (independente do toggle "mostrar resolvidas") — só assim um caso já
   * resolvido, vindo do Centro de Ações, também abre. Não cria um segundo mecanismo de abertura, só
   * chama a mesma função `abrir()` que o botão "Ver detalhes" já usa. */
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    const idAlvo = searchParams.get('abrir');
    if (!idAlvo) return;
    const todos = listarPendencias(dias, true);
    const alvo = todos.find(({ dia, item }) => idDaPendencia(workspace.id, dia.dateKey, item) === idAlvo);
    if (alvo) abrir(alvo);
    /* Consome o parâmetro depois de abrir. Sem isso, fechar a ficha e clicar "Abrir" no MESMO caso
     * de novo não reabriria: a URL não mudaria, então este efeito não voltaria a rodar. Limpar
     * também evita que um F5 reabra sozinho uma ficha que a pessoa já tinha fechado. */
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reage à chegada via link, não a cada mudança de `dias`
  }, [searchParams]);

  /* O item selecionado ja carrega tudo que o calculo precisa (padrao, HE efetiva, correcao) —
   * buscar de novo no armazenamento seria uma segunda leitura do mesmo dado. */
  const heCalculada = useMemo(() => {
    if (!selecionado) return null;
    const it = selecionado.item;
    return calcularHoraExtra(it, { heCorrigida: it._corrigido ? it._heMin : undefined }, workspace.rules.toleranceMin);
  }, [selecionado, workspace.rules.toleranceMin]);

  const pendenciaSelecionada: Pendencia | null = selecionado
    ? pendenciaPorId.get(idDaPendencia(workspace.id, selecionado.dia.dateKey, selecionado.item)) ?? null
    : null;

  /* Explicabilidade (Fase 2, Etapa 4) — narra o que o sistema já decidiu, sem recalcular nada.
   * Só é computável quando a Pendencia já foi materializada (sempre o caso aqui, já que a
   * sincronização roda no efeito acima antes de qualquer "abrir" ser possível). Inclui
   * responsável/prazo/SLA desde a Etapa 6/7 — mesma função, sem uma segunda explicação. */
  const explicacao = selecionado && pendenciaSelecionada
    ? explicarPendencia(
        workspace.id,
        selecionado.dia.dateKey,
        pendenciaSelecionada,
        selecionado.item,
        workspace.rules.toleranceMin,
        workspace.users,
        workspace.rules.alertaAntecedenciaDias,
      )
    : null;

  /* SLA (Fase 2, Etapa 7) — mesma função pura usada no Centro de Ações, nenhuma regra duplicada. */
  const estadoSla = pendenciaSelecionada
    ? calcularEstadoSla(pendenciaSelecionada, workspace.rules.alertaAntecedenciaDias)
    : null;

  const [observacaoRevisao, setObservacaoRevisao] = useState('');

  /* Recomendação de prioridade (Fase 2, Etapa 5) — computada sob demanda a cada render, nunca
   * persistida. `pendenciaSelecionada` já reflete a prioridade EFETIVA (manual); a recomendação é
   * só uma sugestão ao lado, nunca sobrescreve nada sozinha. */
  const recomendacao = selecionado && pendenciaSelecionada
    ? recomendarPrioridade(pendenciaSelecionada, selecionado.item, dias, workspace.rules.recurrenceLimit)
    : null;

  /* Toda alteracao de pendencia passa por aqui: grava no conjunto ativo, recarrega, e so entao
   * registra a auditoria LOCAL (no modo conectado a trilha confiavel ja foi escrita pelo servidor,
   * com o autor vindo da sessao). */
  async function alterarPendencia(nova: Pendencia, trilha: Parameters<typeof registrarAuditoria>[0]) {
    const ok = await gravacao.executar(() => gravar((repo, ctx) => repo.salvarPendencia(ctx.empresaId, nova)));
    if (ok === null) return false;
    if (modo === 'local') registrarAuditoria(trilha);
    return true;
  }

  function mudarPrioridade(prioridade: Prioridade, origem: 'manual' | 'recomendacao' = 'manual') {
    if (!selecionado || !pendenciaSelecionada) return;
    const id = pendenciaSelecionada.id;
    const anterior = pendenciaSelecionada.prioridade;
    void alterarPendencia(atualizarPrioridade(pendenciaSelecionada, prioridade), {
      usuario: usuarioAtual,
      entidade: `Pendência ${id}`,
      acao: origem === 'recomendacao' ? 'Prioridade ajustada para recomendação do sistema' : 'Atualização de prioridade',
      valorAnterior: anterior ? PRIORIDADE_LABEL[anterior] : '—',
      valorNovo: PRIORIDADE_LABEL[prioridade],
      motivo: origem === 'recomendacao' ? (recomendacao?.motivo ?? 'Recomendação do sistema aplicada.') : 'Ajuste manual de prioridade.',
    });
  }

  /* Responsável + Prazo (Fase 2, Etapa 6) — mesmo padrão de mudarPrioridade: escrita imediata (sem
   * "Salvar" separado), auditoria própria, `responsavelId` referencia `UserAccess` de
   * `workspace.users` (nenhuma entidade nova criada). */
  function mudarResponsavel(responsavelId: string) {
    if (!selecionado || !pendenciaSelecionada) return;
    const id = pendenciaSelecionada.id;
    const valorFinal = responsavelId || null;
    const nomeAnterior = workspace.users.find((u) => u.id === pendenciaSelecionada.responsavelId)?.nome ?? '—';
    const nomeNovo = workspace.users.find((u) => u.id === valorFinal)?.nome ?? '—';
    void alterarPendencia(atualizarResponsavel(pendenciaSelecionada, valorFinal), {
      usuario: usuarioAtual,
      entidade: `Pendência ${id}`,
      acao: 'Responsável alterado',
      valorAnterior: nomeAnterior,
      valorNovo: nomeNovo,
      motivo: 'Atribuição manual de responsável.',
    });
  }

  function mudarPrazo(prazo: string) {
    if (!selecionado || !pendenciaSelecionada) return;
    const id = pendenciaSelecionada.id;
    const valorFinal = prazo || null;
    void alterarPendencia(atualizarPrazo(pendenciaSelecionada, valorFinal), {
      usuario: usuarioAtual,
      entidade: `Pendência ${id}`,
      acao: 'Prazo alterado',
      valorAnterior: pendenciaSelecionada.prazo ? dkToLabel(pendenciaSelecionada.prazo) : '—',
      valorNovo: valorFinal ? dkToLabel(valorFinal) : '—',
      motivo: 'Ajuste manual de prazo.',
    });
  }

  function aplicarPrazoSugerido() {
    if (!pendenciaSelecionada) return;
    mudarPrazo(sugerirPrazo(pendenciaSelecionada, workspace.rules.prazoPadraoDias));
  }

  /* Revisão / Aprovação / Reprovação (Fase 2, Etapa 8) — só chamável quando a pendência já está
   * 'justificado' (resolvida). "Resolvido" nunca vira "aprovado" sozinho: a UI só oferece este
   * bloco depois que a resolução já aconteceu, e é sempre uma ação humana explícita. */
  /* A revisao NAO passa por `salvarPendencia`: ela tem rota propria no servidor, com permissao
   * separada de tratamento, e o autor (`revisadoPor`) e resolvido a partir da SESSAO. E isso que
   * impede alguem registrar uma aprovacao em nome de outra pessoa — por isso o cliente nao envia
   * quem revisou. */
  async function revisar(decisao: 'aprovado' | 'reprovado') {
    if (!pendenciaSelecionada) return;
    const id = pendenciaSelecionada.id;
    const observacao = observacaoRevisao.trim() || null;
    const ok = await gravacao.executar(() =>
      gravar((repo, ctx) => repo.revisarPendencia(ctx.empresaId, id, decisao, observacao)),
    );
    if (ok === null) return;
    if (modo === 'local') {
      registrarAuditoria({
        usuario: usuarioAtual,
        entidade: `Pendência ${id}`,
        acao: decisao === 'aprovado' ? 'Pendência aprovada' : 'Pendência reprovada',
        valorAnterior: 'Justificado',
        valorNovo: decisao === 'aprovado' ? 'Aprovado' : 'Reprovado',
        motivo: observacao || `Revisão ${decisao === 'aprovado' ? 'aprovada' : 'reprovada'} sem observação.`,
      });
    }
    setObservacaoRevisao('');
  }

  function aprovar() {
    void revisar('aprovado');
  }

  function reprovar() {
    void revisar('reprovado');
  }

  /* Reabertura (Fase 2, Etapa 8) — só disponível para 'reprovado'. Reabre o CASO no motor pelo
   * caminho já existente (marcarCampo → HECaseState, nunca duplicado) e limpa só os campos de
   * revisão da entidade; o status em si é recalculado pela próxima sincronização, não aqui. */
  async function reabrir() {
    if (!selecionado || !pendenciaSelecionada) return;
    const { dia, item } = selecionado;
    const id = pendenciaSelecionada.id;
    /* Reabre o CASO no motor pelo caminho ja existente e limpa so os campos de revisao da
     * entidade; o status em si e recalculado pela proxima sincronizacao, nunca aqui. */
    await gravacao.executar(async () => {
      await marcarCampo(dia.dateKey, item.motorista, { done: false });
      await gravar((repo, ctx) => repo.salvarPendencia(ctx.empresaId, reabrirRevisao(pendenciaSelecionada)));
    });
    if (modo === 'local') {
      registrarAuditoria({
        usuario: usuarioAtual,
        entidade: `Pendência ${id}`,
        acao: 'Pendência reaberta',
        valorAnterior: 'Reprovado',
        valorNovo: 'Reaberta para tratamento',
        motivo: 'Reabertura manual após reprovação.',
      });
    }
    setSelecionado(null);
  }

  const totalDias = dias.length;
  const totalPendentes = dias.reduce((s, d) => s + d.pendentes, 0);
  const totalHE = dias.reduce((s, d) => s + d.totalHEAtual, 0);

  function abrir(caso: Caso) {
    setSelecionado(caso);
    setObservacaoRevisao('');
    setRascunho({
      setor: caso.item._setor === 'Sem setor definido' ? '' : caso.item._setor,
      causa: caso.item._causa,
      justificativa: caso.item._justificativa,
    });
  }

  async function salvar() {
    if (!selecionado) return;
    const { dia, item } = selecionado;
    const ok = await gravacao.executar(() =>
      marcarCampo(dia.dateKey, item.motorista, {
        setor: rascunho.setor,
        causa: rascunho.causa,
        justificativa: rascunho.justificativa,
      }),
    );
    if (ok === null) return;
    if (modo === 'local') registrarAuditoria({
      usuario: usuarioAtual,
      entidade: `HE real ${dkToLabel(dia.dateKey)} — ${item.motorista}`,
      acao: 'Atualização de caso (Assistente HE)',
      valorAnterior: `setor=${item._setor}; causa=${item._causa || '—'}`,
      valorNovo: `setor=${rascunho.setor || '—'}; causa=${rascunho.causa || '—'}`,
      motivo: rascunho.justificativa || 'Sem justificativa registrada.',
    });
    setSelecionado(null);
  }

  async function marcarResolvido() {
    if (!selecionado) return;
    const { dia, item } = selecionado;
    const ok = await gravacao.executar(() => marcarCampo(dia.dateKey, item.motorista, { done: true }));
    if (ok === null) return;
    if (modo === 'local') registrarAuditoria({
      usuario: usuarioAtual,
      entidade: `HE real ${dkToLabel(dia.dateKey)} — ${item.motorista}`,
      acao: 'Resolução de caso (Assistente HE)',
      valorAnterior: 'pendente',
      valorNovo: 'resolvido',
      motivo: rascunho.justificativa || item._justificativa || 'Marcado como resolvido.',
    });
    setSelecionado(null);
  }

  /* O que a pessoa já digitou e ainda não salvou: o painel pede confirmação antes de fechar. */
  const sujo = !!selecionado && (
    rascunho.setor !== (selecionado.item._setor === 'Sem setor definido' ? '' : selecionado.item._setor) ||
    rascunho.causa !== selecionado.item._causa ||
    rascunho.justificativa !== selecionado.item._justificativa ||
    observacaoRevisao.trim() !== ''
  );

  return (
    <div className="card card-pad section-gap">
      <div className="card-title">
        Casos para decidir
        <button className="btn btn-sm" onClick={refresh}>
          <RefreshCw size={13} aria-hidden />
          Atualizar lista
        </button>
        <FeedbackGravacao estado={gravacao.estado} erro={gravacao.erro} aoRecarregar={() => void recarregar()} />
      </div>

      {/* Sem nenhum dia processado NÃO é "nada pendente": é "nada analisado". Confundir os dois faz
          uma empresa recém-criada parecer uma operação impecável. */}
      {totalDias === 0 ? (
        <AmbienteSemDados
          titulo="Nenhuma jornada foi analisada ainda"
          descricao="As pendências surgem do cruzamento entre ponto, escala, rastreio e horário padrão. Processe o primeiro dia para que as ocorrências apareçam aqui."
        />
      ) : (
        <>
          <div className="chip-row section-gap">
            <span className="badge badge-gray">{totalDias} dia(s) processado(s)</span>
            <span className="badge badge-blue">{minToStrSigned(totalHE)} de HE1 acumulado</span>
            <span className={`badge ${totalPendentes ? 'badge-red' : 'badge-green'}`}>{totalPendentes} pendente(s)</span>
          </div>

          <div className="toolbar">
            <label className="check-rotulo">
              <input type="checkbox" checked={mostrarResolvidas} onChange={(e) => setMostrarResolvidas(e.target.checked)} />
              mostrar resolvidas
            </label>
            <div className="spacer" />
            <span className="text-faint texto-sm">{casos.length} caso(s)</span>
          </div>

          {casos.length === 0 ? (
            <div className="empty-state">
              <Sparkles size={26} aria-hidden />
              <div className="empty-state__titulo">Operação sem pendências no período</div>
              <div className="mt-1">
                {totalDias} dia(s) analisado(s) e nenhuma ocorrência aguardando decisão.
              </div>
            </div>
          ) : (
            <PendenciasTabela casos={casos} workspaceId={workspace.id} pendenciaPorId={pendenciaPorId} aoAbrir={abrir} />
          )}
        </>
      )}

      {selecionado && (
        <PendenciaDrawer
          caso={selecionado}
          pendencia={pendenciaSelecionada}
          explicacao={explicacao}
          estadoSla={estadoSla}
          recomendacao={recomendacao}
          heCalculada={heCalculada}
          usuarios={workspace.users}
          prazoPadraoDias={workspace.rules.prazoPadraoDias}
          setorOpts={setorOpts}
          causaOpts={workspace.causaOpts}
          rascunho={rascunho}
          aoMudarRascunho={(parcial) => setRascunho((r) => ({ ...r, ...parcial }))}
          observacaoRevisao={observacaoRevisao}
          aoMudarObservacao={setObservacaoRevisao}
          sujo={sujo}
          podeTratar={podeTratar}
          podeRevisar={podeRevisar}
          ocupado={gravacao.estado === 'salvando'}
          aoFechar={() => setSelecionado(null)}
          aoMudarResponsavel={mudarResponsavel}
          aoMudarPrazo={mudarPrazo}
          aoSugerirPrazo={aplicarPrazoSugerido}
          aoMudarPrioridade={mudarPrioridade}
          aoMarcarResolvido={() => void marcarResolvido()}
          aoSalvar={() => void salvar()}
          aoAprovar={aprovar}
          aoReprovar={reprovar}
          aoReabrir={() => void reabrir()}
        />
      )}
    </div>
  );
}
