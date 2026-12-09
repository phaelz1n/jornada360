import { useEffect, useMemo, useState } from 'react';
import { IMPORT_SOURCES, createImportState, setSourceFile } from './importacao-model.js';
import { readWorkbookRows } from './xlsx-reader.js';
import { extractReportDate, extractReportDateFromFilename } from '../processamento/planilha-normalizer.js';

function formatSize(bytes) {
  if (!bytes) return '';
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ImportacaoPanel({ onProcess, draft, onDraftChange }) {
  const [state, setState] = useState(() => draft?.state || createImportState());
  const [dateKey, setDateKey] = useState(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; });
  const [message, setMessage] = useState('');
  const [rowData, setRowData] = useState(() => draft?.rowData || {});
  const selectedCount = useMemo(() => Object.values(state.files).filter(Boolean).length, [state.files]);
  useEffect(() => { onDraftChange?.({ state, rowData, dateKey }); }, [state, rowData, dateKey, onDraftChange]);
  useEffect(() => {
    const onSyncError = event => setMessage(`Falha ao salvar no Firebase: ${event.detail?.message || 'verifique as permissões.'}`);
    window.addEventListener('jornada360:sync-error', onSyncError);
    return () => window.removeEventListener('jornada360:sync-error', onSyncError);
  }, []);

  async function chooseFile(sourceId, event) {
    const file = event.target.files?.[0] || null;
    setState(current => setSourceFile(current, sourceId, file));
    setMessage('');
    if (file && window.XLSX) {
      try {
        const rows = await readWorkbookRows(file, window.XLSX, { raw: sourceId === 'horarioPadrao' });
        if (sourceId === 'espelhoHoje') {
          const detectedDate = extractReportDate(rows) || extractReportDateFromFilename(file.name);
          if (detectedDate) setDateKey(detectedDate);
        }
        setRowData(current => ({ ...current, [sourceId]: rows }));
        setState(current => ({ ...current, rows: { ...(current.rows || {}), [sourceId]: rows.length } }));
      } catch (error) {
        setMessage(`Não foi possível ler ${file.name}: ${error.message}`);
      }
    } else if (file) setMessage('Leitor de planilhas ainda está carregando. Atualize a página e tente novamente.');
  }

  function process() {
    if (!state.ready) {
      setMessage('Selecione espelho de ponto, escala e rastreador para processar o dia.');
      return;
    }
    setMessage('Arquivos prontos. O processamento atual será utilizado nesta etapa.');
    onProcess?.({ files: state.files, rows: state.rows || {}, rowData, dateKey });
  }

  const missing = IMPORT_SOURCES.filter(source => source.required && !state.files[source.id]);
  const failed = /^(Falha|Não foi possível|Selecione|Leitor)/.test(message);
  return <section className="panel import-panel" aria-labelledby="import-title">
    <div className="panel-head"><div><span className="eyebrow">Entrada de dados</span><h2 id="import-title">Arquivos do dia</h2><p>O horário padrão vem do cadastro de motoristas. A planilha de padrão serve só para migração ou conferência.</p></div><span className="badge badge-info num">{selectedCount}/{IMPORT_SOURCES.length} arquivos</span></div>
    <label className="field import-date">Data do relatório <input type="date" value={dateKey} onChange={event => setDateKey(event.target.value)} /></label>
    <div className="source-grid">{IMPORT_SOURCES.map(source => { const file = state.files[source.id]; return <label className={`source-card ${file ? 'selected' : ''}`} key={source.id}>
      <input type="file" accept=".xlsx,.xls,.csv" onChange={event => chooseFile(source.id, event)} />
      <span className="source-icon" aria-hidden="true">{source.icon}</span><span className="source-copy"><strong>{source.label}</strong><small>{source.required ? 'Obrigatório' : 'Opcional'} · {source.description}</small>{file && <em>{file.name} {formatSize(file.size)}{state.rows?.[source.id] ? ` · ${state.rows[source.id]} linhas lidas` : ''}</em>}</span><span className="source-action">{file ? 'Trocar' : 'Selecionar'}</span>
    </label>; })}</div>
    {message && <div className={`notice ${failed ? 'notice-error' : ''}`} role="status">{message}</div>}
    <div className="import-actions"><button className="btn btn-primary import-button" type="button" onClick={process} disabled={!state.ready} aria-describedby="import-hint">Processar dia <span aria-hidden="true">→</span></button><p id="import-hint" className="import-hint">{state.ready ? 'Tudo pronto para processar o dia.' : `Falta selecionar: ${missing.map(source => source.label).join(', ') || 'os arquivos obrigatórios'}.`}</p></div>
  </section>;
}
