import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { BottomNav } from './BottomNav';
import { BotaoFeedback } from '../ui/Feedback';
import { useMediaQuery, MEDIA_CELULAR } from '../../hooks/useMediaQuery';

const FULL_BLEED_ROUTES = ['/motor-he'];

export function AppLayout() {
  const location = useLocation();
  const fullBleed = FULL_BLEED_ROUTES.includes(location.pathname);
  const celular = useMediaQuery(MEDIA_CELULAR);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <Sidebar />
      <div className="main-area">
        <Topbar />
        <main id="conteudo" tabIndex={-1} className={fullBleed ? 'main-full' : 'page'}>
          <Outlet />
        </main>
      </div>
      {celular && <BottomNav />}
      {/* Programa piloto: canal de relato sempre à mão, em qualquer tela. Não aparece na
          demonstração — lá não há empresa real de quem o relato partiria. */}
      <BotaoFeedback />
    </div>
  );
}
