/* Datas "de calendário" no fuso LOCAL do usuário.
 *
 * Prazos, vencimentos e nomes de arquivo são datas que a pessoa enxerga no calendário dela
 * (YYYY-MM-DD). `toISOString().slice(0, 10)` devolve a data em UTC — em UTC-3, a partir das 21h
 * isso já é "amanhã", o que fazia pendência com prazo hoje aparecer como vencida à noite. */

const dois = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD da data no fuso local. */
export function dataLocalStr(d: Date = new Date()): string {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
