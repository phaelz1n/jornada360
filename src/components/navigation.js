// Navegação agrupada por tarefa. `label` é a chave usada pelo AppShell e pelos testes;
// `navLabel` é o texto exibido quando precisa ser mais claro que a chave.
export const NAVIGATION_GROUPS = Object.freeze([
  { label: 'Início', icon: 'home', section: 'Hoje', primary: true },
  { label: 'Férias', icon: 'calendar', section: 'Sistema', system: 'ferias' },
  { label: 'Importação', icon: 'upload', section: 'Rotina do dia', primary: true },
  { label: 'Processamento', icon: 'process', section: 'Rotina do dia' },
  { label: 'Checklist', icon: 'check', section: 'Rotina do dia', primary: true },
  { label: 'Relatórios', icon: 'chart', section: 'Análise', primary: true },
  { label: 'Ocorrências', icon: 'alert', section: 'Análise' },
  { label: 'Cadastros', icon: 'users', section: 'Gestão' },
  { label: 'Firebase', icon: 'cloud', section: 'Gestão', navLabel: 'Sincronização' }
]);

export function navigationSections(groups) {
  const sections = [];
  for (const group of groups) {
    const current = sections.at(-1);
    if (current && current.title === group.section) current.items.push(group);
    else sections.push({ title: group.section, items: [group] });
  }
  return sections;
}
