/* Placeholder de carregamento: linhas cinza no lugar do conteúdo, com anúncio para leitor de tela. */
export function EsqueletoLista({ linhas = 4, texto = 'Carregando…' }: { linhas?: number; texto?: string }) {
  return (
    <div className="skeleton-linhas" role="status" aria-live="polite" aria-label={texto}>
      {Array.from({ length: linhas }, (_, i) => (
        <span key={i} className="skeleton" aria-hidden style={{ width: `${92 - (i % 3) * 14}%` }} />
      ))}
    </div>
  );
}
