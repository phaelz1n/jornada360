import { useState } from 'react';
import { buildMigrationPayload, migrationStats } from './backup-migration.js';
import { migrateBackupToFirestore } from '../lib/firestore-migration.js';

export function MigrationPanel({ onMigrated }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true); setMessage('Lendo backup local...'); window.dispatchEvent(new CustomEvent('jornada360:sync-start'));
    try {
      const payload = buildMigrationPayload(JSON.parse(await file.text()));
      const stats = migrationStats(payload);
      setMessage(`Backup pronto: ${stats.drivers} motoristas e ${stats.days} dias.`);
      const result = await migrateBackupToFirestore(payload, (done, total) => setMessage(`Migrando dados... ${done}/${total}`));
      onMigrated?.(payload.days.at(-1)?.snapshot || { items: [] });
      window.dispatchEvent(new CustomEvent('jornada360:sync-success'));
      setMessage(`Migração concluída: ${result.drivers} motoristas e ${result.days} dias enviados ao Firebase.`);
    } catch (error) { window.dispatchEvent(new CustomEvent('jornada360:sync-error', { detail: { message: error?.message || 'Não foi possível migrar o backup.' } })); setMessage(`Não foi possível migrar: ${error.message}`); }
    finally { setBusy(false); event.target.value = ''; }
  }
  return <section className="panel migration-panel" aria-labelledby="mig-title"><span className="eyebrow">Dados locais</span><h2 id="mig-title">Migrar conteúdo do sistema antigo</h2><p>Selecione o arquivo JSON exportado pelo HTML local. Os nomes, setores, dias processados e validações serão copiados para o sistema novo.</p><label className="btn btn-primary file-btn migration-upload">{busy ? 'Migrando...' : 'Selecionar backup JSON'}<input type="file" accept="application/json,.json" disabled={busy} onChange={handleFile} /></label>{message && <div className={`notice ${/^Não foi possível/.test(message) ? 'notice-error' : ''}`} role="status">{message}</div>}</section>;
}
