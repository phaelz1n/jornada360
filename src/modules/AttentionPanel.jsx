import { useState } from 'react';
import { Icon } from '../components/icons.jsx';

// Ordem = prioridade: o que exige ação primeiro. Cores semânticas fixas (vermelho = divergência, âmbar = atenção, roxo = suspeita).
const RISKS = [
  ['interjornada', 'Interjornada', 'danger', 'Descanso entre jornadas a conferir'],
  ['intrajornada', 'Intrajornada', 'danger', 'Intervalo dentro da jornada a conferir'],
  ['rastreioDivergente', 'Rastreio divergente', 'suspect', 'Rastreador não confirma o ponto'],
  ['foraDaEscala', 'Fora da escala', 'warn', 'Veículo rodou fora do horário da escala'],
  ['semPadrao', 'Sem padrão', 'warn', 'Motorista sem horário padrão no cadastro']
];

const dateBr = value => String(value || '').split('-').reverse().join('/');

export function AttentionPanel({ analytics }) {
  const [selectedRisk, setSelectedRisk] = useState('');
  const [selectedPerson, setSelectedPerson] = useState(null);
  const risks = analytics?.riskMatrix || {};
  const riskDetails = analytics?.riskDetails || {};
  const riskEvidence = analytics?.riskEvidence || {};
  const total = RISKS.reduce((sum, [key]) => sum + (Number(risks[key]) || 0), 0);
  const selected = RISKS.find(([key]) => key === selectedRisk);
  const people = riskDetails[selectedRisk] || [];
  return <section className="attention-panel card" aria-labelledby="attention-title">
    <div className="attention-head">
      <div><h2 id="attention-title">Precisa de atenção</h2><p>Pontos do período que pedem conferência, do mais urgente ao menos urgente.</p></div>
      <span className={`badge ${total ? 'badge-danger' : 'badge-ok'}`}>{total ? `${total} ${total === 1 ? 'caso' : 'casos'}` : 'Tudo em ordem'}</span>
    </div>
    {total === 0 && <p className="attention-clear"><Icon name="check" size={18} /> Nenhuma pendência de jornada neste recorte.</p>}
    <ul className="attention-list">
      {RISKS.map(([key, label, tone, hint]) => {
        const count = Number(risks[key]) || 0;
        const open = selectedRisk === key;
        return <li key={key}>
          <button type="button" className={`attention-row tone-${count ? tone : 'none'} ${open ? 'open' : ''}`} aria-expanded={open} disabled={!count} onClick={() => { setSelectedPerson(null); setSelectedRisk(current => current === key ? '' : key); }}>
            <span className="attention-count num">{count}</span>
            <span className="attention-copy"><strong>{label}</strong><small>{hint}</small></span>
            {count > 0 && <Icon name="chevron" size={18} className="attention-chevron" />}
          </button>
          {open && <div className="attention-details">
            <p className="attention-details-title">{selected?.[1]}: {people.length} {people.length === 1 ? 'pessoa' : 'pessoas'}</p>
            <div className="attention-people">{people.map(name => <button type="button" className={`chip ${selectedPerson?.motorista === name ? 'on' : ''}`} key={name} onClick={() => setSelectedPerson((riskEvidence[selectedRisk] || []).find(item => item.motorista === name) || { motorista: name })}>{name}</button>)}</div>
            {!people.length && <p className="attention-empty">Nenhuma pessoa neste recorte.</p>}
            {selectedPerson?.motorista && <div className="attention-evidence"><strong>{selectedPerson.motorista}</strong>{selectedPerson.dateKey && <span>Dia do problema: <b className="num">{dateBr(selectedPerson.dateKey)}</b></span>}{selectedPerson.batidas?.length > 0 && <span>Batidas do dia: <b className="num">{selectedPerson.batidas.join(' · ')}</b></span>}{selectedPerson.previousDateKey && <span>Dia anterior: <b className="num">{dateBr(selectedPerson.previousDateKey)}</b> · {selectedPerson.previousBatidas?.length ? <b className="num">{selectedPerson.previousBatidas.join(' · ')}</b> : 'sem batidas registradas'}</span>}</div>}
          </div>}
        </li>;
      })}
    </ul>
  </section>;
}
