# Redesign UX/UI do Jornada360, fases 1 a 3

## Intenção
O visual atual é um dark dashboard verde genérico, a navegação é plana e quebra no celular, e o Dashboard não tem hierarquia. O usuário (RH, gestores e colaboradores da Trans Pinho) quer identidade própria, navegação clara e boa experiência no celular.

## Objetivos
- Identidade visual baseada no azul dos ônibus da Trans Pinho (marinho `#103557`).
- Tema claro por padrão; as cores passam a vir de tokens.
- Navegação agrupada por tarefa e filtrada por papel, com barra inferior no celular.
- Dashboard com hierarquia: "atenção agora" como destaque, KPIs principais e o resto abaixo.

## Não objetivos
- Fases 4 a 8 (Pendências, demais telas, Configurações, telas públicas, polimento final).
- Qualquer mudança em lógica de negócio, dados ou autenticação.

## Anti-objetivos
- Quebrar testes existentes ou fluxos que funcionam.
- Colidir com o trabalho de Firebase em andamento.

## Restrições
- Não tocar em `src/firebase/`, `firebase.json`, `.env.firebase.example`, `.git.broken/`, `src/auth/`, `src/api/`, `src/repositories/`, `src/workspace/`, `src/data/`, `src/services/`, `src/analytics/`, `src/engine/`.
- Em Sidebar, Topbar e Dashboard, mudar só markup e classes, sem alterar chamadas, efeitos e dependências.
- Um commit por fase, só com os arquivos da fase. Os arquivos modificados do Firebase ficam fora.
- Se rótulos do menu mudarem, atualizar `App.test.tsx` na mesma fase.
- Respeitar `prefers-reduced-motion`; motion só em resposta a ações do usuário.

## Abordagens consideradas
- **A (escolhida pelo usuário):** auditoria, depois fases com um commit cada.
- B: redesign de tudo de uma vez (diff grande demais).
- C: só tokens (não resolve navegação).

## Decisões
- Paleta: marinho `#103557` (sidebar, títulos, botão principal), azul médio `#2A6CB0` (ativo e links, tom escolhido por mim), azul claro `#E8EFF7`, fundo `#F4F6F9`, cards `#FFFFFF`. Status fixos: verde `#1F8A5B`, vermelho `#C8402F`, âmbar `#E8A317`.
- Tipografia (minha escolha): fonte de UI sem serifa com pesos 500-700, `tabular-nums` nas horas, escala em tokens.
- Tema escuro opcional via `data-theme`; os nomes antigos das variáveis ficam como alias para não quebrar o que ainda os usa.
- Cores dos gráficos num único `chartTheme`.
- Navegação: Hoje (Dashboard, Pendências, Centro de Ações), Operação, Análise, Gestão; barra inferior no celular com 4-5 destinos e "Mais".

## Deixado ao implementador
Escolha final de fonte, escala de espaçamento, detalhes de layout do Dashboard e quais itens vão na barra inferior.
