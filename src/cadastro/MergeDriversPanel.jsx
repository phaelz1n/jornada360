import { useState } from 'react';
import { findSimilarDriverNames, preferDuplicateKeep } from './motoristas-duplicates.js';
import { mergeDriverDocuments } from '../lib/firestore-writes.js';

export function MergeDriversPanel({ drivers = [], acceptedPairs = [] }) {
  const [notice, setNotice] = useState('');
  const pairs = findSimilarDriverNames(drivers, acceptedPairs);
  async function merge(pair) {
    const [keepName, removeName] = preferDuplicateKeep(drivers, pair);
    const keep = drivers.find(driver => driver.nome === keepName);
    const remove = drivers.find(driver => driver.nome === removeName);
    if (!keep || !remove || !window.confirm(`Manter “${keep.nome}” e excluir “${remove.nome}”? Históricos não serão apagados.`)) return;
    try { await mergeDriverDocuments(keep, remove); setNotice(`“${remove.nome}” foi mesclado em “${keep.nome}”.`); } catch { setNotice('Não foi possível mesclar os cadastros.'); }
  }
  if (!pairs.length && !notice) return null;
  return <section className="panel merge-panel" aria-labelledby="merge-title"><span className="eyebrow">Revisão de cadastro</span><h2 id="merge-title">Possíveis duplicidades</h2>{notice && <div className="notice notice-ok" role="status">{notice}</div>}{pairs.map(pair => { const [keepName, removeName] = preferDuplicateKeep(drivers, pair); return <div className="register-row" key={pair.join('|')}><span>{pair[0]} / {pair[1]}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => merge(pair)}>Manter cadastro com padrão ({keepName}) e excluir {removeName}</button></div>; })}</section>;
}
