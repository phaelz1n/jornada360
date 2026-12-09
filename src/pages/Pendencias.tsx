import { RealPendenciasSection } from '../components/he/RealPendenciasSection';

export default function Pendencias() {
  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pendências</h1>
          <p className="page-subtitle">Casos de jornada que esperam uma decisão sua: abra um caso, justifique, marque como resolvido e, se for revisor, aprove ou reprove.</p>
        </div>
      </div>

      <RealPendenciasSection />
    </>
  );
}
