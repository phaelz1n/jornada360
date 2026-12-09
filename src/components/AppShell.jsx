import whiteLogo from '../assets/logo-transpinho-white.png';
import { useEffect, useRef, useState } from 'react';
import { NAVIGATION_GROUPS, navigationSections } from './navigation.js';
import { Icon } from './icons.jsx';
import { SECTION_CONTENT } from './sections.js';
import { ImportacaoPanel } from '../importacao/ImportacaoPanel.jsx';
import { ChecklistPanel } from '../checklist/ChecklistPanel.jsx';
import { buildImportRecord } from '../dados/import-record.js';
import { MigrationPanel } from '../dados/MigrationPanel.jsx';
import { ProcessingPanel, ReportsPanel, RegistersPanel } from '../modules/OperationalModules.jsx';
import { MergeDriversPanel } from '../cadastro/MergeDriversPanel.jsx';
import { extractPointRows, extractReportDate, extractScaleRows, extractStandardRows } from '../processamento/planilha-normalizer.js';
import { applyDriverStandard, driverToStandardRow, mergeDriverStandardRows, normalizeDriverName, prepareProcessedDay } from '../processamento/processamento-model.js';
import { crossSources } from '../processamento/cruzamento.js';
import { normalizeTrackerRows } from '../importacao/rastreador-normalizer.js';
import { InicioDashboard } from '../modules/InicioDashboard.jsx';
import { OcorrenciasPanel } from '../modules/OcorrenciasPanel.jsx';
import { dedupeSnapshots } from '../dados/snapshot-history.js';
import { DateCalendar } from '../modules/OperationalModules.jsx';
import { syncLabel, syncTone } from '../dados/sync-state.js';
import { FeriasPanel } from '../ferias/FeriasPanel.jsx';
import { SystemHub } from './SystemHub.jsx';
import { AccessManager } from './AccessManager.jsx';
import { canAccessSystem } from '../auth/system-access.js';
import { loadSystemPermission, subscribeSystemPermissions } from '../auth/permissions-store.js';
import { firestoreStore } from '../lib/firestore-store.js';
import { buildDuplicateAliasMap, resolveDuplicateName } from '../cadastro/motoristas-duplicates.js';

function ChecklistHistory({ liveData }) {
  const dates = dedupeSnapshots(liveData?.snapshots || []);
  const [dateKey, setDateKey] = useState(liveData?.dateKey || dates.at(-1)?.dateKey || 'latest');
  return <><div className="history-picker"><b>Dia do checklist</b>{dates.length ? <DateCalendar snapshots={dates} selected={dateKey} onSelect={setDateKey} /> : <span className="history-empty">Nenhuma data disponível</span>}</div><ChecklistPanel key={dateKey} snapshotItems={liveData?.items} snapshots={dates} dateKey={dateKey} /></>;
}

function asList(value) {
  return Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : [];
}

function normalizeDashboardData(value) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    ...source,
    items: asList(source.items),
    snapshots: asList(source.snapshots).map(snapshot => ({
      ...snapshot,
      items: asList(snapshot?.items)
    }))
  };
}

export function AppShell({ user, dashboardData, onLogout }) {
  const initialPath = window.location.pathname;
  const initialAdminPage = initialPath === '/administracao/acessos';
  const initialJourneyPage = initialPath === '/jornada';
  const initialVacationPage = initialPath === '/ferias';
  const [activeSection, setActiveSection] = useState(initialAdminPage ? 'Acessos' : initialVacationPage ? 'Férias' : 'Início');
  const [showSystemHub, setShowSystemHub] = useState(!initialAdminPage && !initialJourneyPage && !initialVacationPage);
  const [systemPermissions, setSystemPermissions] = useState({});
  const [liveData, setLiveData] = useState(() => normalizeDashboardData(dashboardData));
  const [motoristas, setMotoristas] = useState([]);
  const [acceptedDuplicatePairs, setAcceptedDuplicatePairs] = useState([]);
  const [checklistDetails, setChecklistDetails] = useState({});
  const [eventos, setEventos] = useState([]);
  const [importDraft, setImportDraft] = useState(null);
  const [syncStatus, setSyncStatus] = useState('idle');
  const [profileOpen, setProfileOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const mainRef = useRef(null);
  const firstRender = useRef(true);
  const profileRef = useRef(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('jornada360:dark-mode') === 'true');
  const section = SECTION_CONTENT[activeSection];
  const vacationPage = !showSystemHub && activeSection === 'Férias';

  useEffect(() => {
    if (user?.email?.toLowerCase() === 'operacional4@transpinho.com') return subscribeSystemPermissions(setSystemPermissions, () => {});
    let active = true;
    loadSystemPermission(user?.email).then(permissions => { if (active && permissions) setSystemPermissions(permissions); }).catch(() => {});
    return () => { active = false; };
  }, [user?.email]);

  useEffect(() => {
    if (!user || initialAdminPage || initialJourneyPage || initialVacationPage) return;
    window.history.replaceState({}, '', '/acessos');
  }, [user]);

  useEffect(() => {
    localStorage.setItem('jornada360:dark-mode', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    setLiveData(normalizeDashboardData(dashboardData));
  }, [dashboardData]);

  useEffect(() => {
    let active = true;
    const dates = asList(liveData.snapshots).map(snapshot => snapshot.dateKey).filter(Boolean);
    const loadDetails = () => Promise.all(dates.map(async dateKey => [dateKey, (await firestoreStore.get(`checklist/${dateKey}`))?.details || {}]))
      .then(entries => { if (active) setChecklistDetails(Object.fromEntries(entries)); }).catch(() => {});
    loadDetails();
    window.addEventListener('jornada360:sync-success', loadDetails);
    return () => { active = false; window.removeEventListener('jornada360:sync-success', loadDetails); };
  }, [liveData.snapshots]);

  useEffect(() => {
    const driverList = asList(motoristas);
    if (!driverList.length) return;
    const duplicateAliases = buildDuplicateAliasMap(acceptedDuplicatePairs);
    const cadastro = Object.fromEntries(driverList.map(driver => [normalizeDriverName(driver.nome), driver]));
    const applySectors = items => asList(items).map(item => {
      const resolvedName = resolveDuplicateName(item.motorista || item.nome, duplicateAliases);
      const driver = cadastro[normalizeDriverName(resolvedName)];
      if (!driver) return item;
      const next = driver.horarios?.length ? applyDriverStandard(item, driver) : item;
      const setor = driver.setor || driver.categoria || 'Sem setor';
      return { ...next, motorista: driver.nome, setorAtual: setor, setor };
    });
    const refreshSnapshot = snapshot => prepareProcessedDay({ ...snapshot, items: applySectors(snapshot.items || []), cadastro });
    setLiveData(current => ({
      ...current,
      items: applySectors(current.items || []),
      snapshots: asList(current.snapshots).map(refreshSnapshot),
    }));
  }, [motoristas, acceptedDuplicatePairs, liveData.snapshots?.length]);

  useEffect(() => {
    const refreshSnapshot = event => {
      const detail = event.detail || {};
      if (!detail.dateKey) return;
      setLiveData(current => {
        const nextSnapshot = { dateKey: detail.dateKey, items: asList(detail.items), summary: detail.summary || {}, updatedAt: detail.updatedAt || new Date().toISOString() };
        const snapshots = [...asList(current.snapshots).filter(snapshot => snapshot.dateKey !== detail.dateKey), nextSnapshot].sort((a, b) => String(a.dateKey).localeCompare(String(b.dateKey)));
        return { ...current, items: asList(detail.items).length ? asList(detail.items) : asList(current.items), dateKey: detail.dateKey, snapshots, source: 'firebase' };
      });
    };
    window.addEventListener('jornada360:data-updated', refreshSnapshot);
    return () => window.removeEventListener('jornada360:data-updated', refreshSnapshot);
  }, []);

  useEffect(() => {
    const onSyncStart = () => setSyncStatus('saving');
    const onSyncSuccess = () => setSyncStatus('saved');
    const onSyncError = () => setSyncStatus('error');
    const onSyncReadError = () => setSyncStatus(current => current === 'saved' || current === 'idle' ? 'stale' : current);
    window.addEventListener('jornada360:sync-start', onSyncStart);
    window.addEventListener('jornada360:sync-success', onSyncSuccess);
    window.addEventListener('jornada360:sync-error', onSyncError);
    window.addEventListener('jornada360:sync-read-error', onSyncReadError);
    return () => { window.removeEventListener('jornada360:sync-start', onSyncStart); window.removeEventListener('jornada360:sync-success', onSyncSuccess); window.removeEventListener('jornada360:sync-error', onSyncError); window.removeEventListener('jornada360:sync-read-error', onSyncReadError); };
  }, []);

  useEffect(() => {
    let unsubscribe = () => {};
    let unsubscribeEvents = () => {};
    let unsubscribeDrivers = () => {};
    let unsubscribeDuplicatePairs = () => {};
    unsubscribe = firestoreStore.subscribe('snapshots_dias', snapshots => {
        const ordered = dedupeSnapshots(snapshots).map(snapshot => ({
          ...snapshot,
          items: asList(snapshot?.items)
        }));
        const latest = ordered.at(-1);
        if (latest) setLiveData(current => ({ ...current, items: asList(latest.items), dateKey: latest.dateKey, snapshots: asList(ordered), source: 'firebase' }));
      }, error => window.dispatchEvent(new CustomEvent('jornada360:sync-read-error', { detail: { message: error?.message || 'Não foi possível ler os snapshots do Firebase.' } })));
      unsubscribeEvents = firestoreStore.subscribe('ocorrencias', events => setEventos(asList(events)), error => { setEventos([]); window.dispatchEvent(new CustomEvent('jornada360:sync-read-error', { detail: { message: error?.message || 'Não foi possível ler as ocorrências do Firebase.' } })); });
      unsubscribeDrivers = firestoreStore.subscribe('motoristas', drivers => {
        const driverList = asList(drivers);
        setMotoristas(driverList);
        setAcceptedDuplicatePairs(driverList.flatMap(driver => asList(driver.duplicateAliases)));
      }, error => { setMotoristas([]); setAcceptedDuplicatePairs([]); window.dispatchEvent(new CustomEvent('jornada360:sync-read-error', { detail: { message: error?.message || 'Não foi possível ler o cadastro do Firebase.' } })); });
      unsubscribeDuplicatePairs = () => {};
    return () => { unsubscribe(); unsubscribeEvents(); unsubscribeDrivers(); unsubscribeDuplicatePairs(); };
  }, []);

  async function handleImportComplete(payload) {
    const pointRows = extractPointRows(payload.rowData?.espelhoHoje || []);
    const dateKey = extractReportDate(payload.rowData?.espelhoHoje || []) || payload.dateKey || new Date().toISOString().slice(0, 10);
    const duplicateAliases = buildDuplicateAliasMap(acceptedDuplicatePairs);
    const resolveRows = rows => asList(rows).map(row => ({ ...row, motorista: resolveDuplicateName(row.motorista || row.nome, duplicateAliases) }));
    const previousPointRows = resolveRows(extractPointRows(payload.rowData?.espelhoOntem || []));
    const importedStandardRows = resolveRows(extractStandardRows(payload.rowData?.horarioPadrao || []));
    const driversWithImportedStandard = mergeDriverStandardRows(motoristas, importedStandardRows);
    const normalizedPointRows = pointRows.map(row => ({ ...row, motorista: resolveDuplicateName(row.motorista, duplicateAliases) }));
    const knownDrivers = new Map(driversWithImportedStandard.map(driver => [normalizeDriverName(driver.nome), driver]));
    const newDrivers = [...new Map(normalizedPointRows.map(row => [normalizeDriverName(row.motorista), row.motorista]).filter(([key]) => key && !knownDrivers.has(key))).values()].map(nome => ({ nome, setor: 'Sem setor', padraoStatus: 'pendente', horarios: [], extraNormalPadrao: 0 }));
    const driversForImport = [...driversWithImportedStandard, ...newDrivers];
    const cadastro = Object.fromEntries(driversForImport.map(driver => [normalizeDriverName(driver.nome), driver]));
    const scaleRows = resolveRows(extractScaleRows(payload.rowData?.escala || [], dateKey));
    const items = crossSources({ pointRows: normalizedPointRows.map(row => ({ ...row, dateKey })), previousPointRows, scaleRows, trackerRows: normalizeTrackerRows(payload.rowData?.rastreador || []), standardRows: driversForImport.map(driver => driverToStandardRow(driver, dateKey)), cadastro });
    const processedDay = prepareProcessedDay({ dateKey, items, cadastro });
    const record = buildImportRecord({ ...payload, actorEmail: user?.email });
    window.dispatchEvent(new CustomEvent('jornada360:sync-start'));
    try {
      const { saveDriver, saveImportRecord, saveImportAndProcessedDay } = await import('../lib/firestore-writes.js');
      const importedDrivers = driversWithImportedStandard.filter(driver => importedStandardRows.some(row => normalizeDriverName(row.motorista) === normalizeDriverName(driver.nome)));
      if (importedDrivers.length || newDrivers.length) { await Promise.all([...importedDrivers, ...newDrivers].map(saveDriver)); setMotoristas(driversForImport); }
      if (pointRows.length) await saveImportAndProcessedDay(record, processedDay);
      else await saveImportRecord(record);
      window.dispatchEvent(new CustomEvent('jornada360:data-updated', { detail: processedDay }));
      window.dispatchEvent(new CustomEvent('jornada360:sync-success'));
    } catch (error) {
      console.warn('Não foi possível salvar o histórico de importação:', error);
      window.dispatchEvent(new CustomEvent('jornada360:sync-error', { detail: { message: error?.message || 'Não foi possível sincronizar com o Firebase.' } }));
    }
    setActiveSection('Processamento');
  }

  const visibleGroups = NAVIGATION_GROUPS.filter(group => !group.system || canAccessSystem(user?.email, group.system, systemPermissions)).filter(group => vacationPage ? group.label === 'Férias' : group.label !== 'Férias');
  const navSections = navigationSections(visibleGroups);
  const bottomItems = visibleGroups.filter(group => group.primary);
  const currentGroup = NAVIGATION_GROUPS.find(group => group.label === activeSection);
  const pageTitle = showSystemHub ? 'Seus sistemas' : activeSection === 'Acessos' ? 'Gerenciamento de acessos' : section?.title;
  const pageIntro = showSystemHub ? 'Escolha o ambiente que deseja acessar. As permissões são vinculadas à sua conta.' : activeSection === 'Acessos' ? 'Administre os sistemas liberados para cada conta.' : section?.description;
  const crumb = showSystemHub ? 'Portal Transpinho' : activeSection === 'Acessos' ? 'Administração' : [vacationPage ? 'Férias' : 'Jornada360', currentGroup?.section !== 'Sistema' && currentGroup?.section].filter(Boolean).join(' · ');

  function goTo(label) { setShowSystemHub(false); setActiveSection(label); setNavOpen(false); }

  useEffect(() => {
    document.title = `${pageTitle || 'Jornada360'} · Jornada360`;
    if (mainRef.current && !firstRender.current) { window.scrollTo(0, 0); mainRef.current.focus({ preventScroll: true }); }
    firstRender.current = false;
  }, [activeSection, showSystemHub]);

  useEffect(() => {
    if (!profileOpen && !navOpen) return undefined;
    const onKey = event => { if (event.key === 'Escape') { setProfileOpen(false); setNavOpen(false); } };
    const onPointer = event => { if (profileOpen && profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer); };
  }, [profileOpen, navOpen]);

  return (
    <div className={`shell ${darkMode ? 'theme-dark' : ''} ${navOpen ? 'nav-open' : ''}`}>
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <aside className="sidebar" id="menu-lateral" aria-label="Menu lateral">
        <div className="sidebar-head"><img src={whiteLogo} alt="Transpinho" className="sidebar-logo" /><button type="button" className="icon-btn drawer-close" aria-label="Fechar menu" onClick={() => setNavOpen(false)}><Icon name="close" /></button></div>
        <div className="product-mark"><span className="product-dot" aria-hidden="true" />{showSystemHub ? 'Sistemas' : vacationPage ? 'Férias' : 'Jornada360'}</div>
        {!showSystemHub && <nav aria-label="Navegação principal">
          {navSections.map(group => <div className="nav-section" key={group.title}>{group.title !== 'Sistema' && <p className="nav-section-title">{group.title}</p>}{group.items.map(item => <button className={`nav-item ${activeSection === item.label ? 'active' : ''}`} key={item.label} type="button" aria-current={activeSection === item.label ? 'page' : undefined} onClick={() => goTo(item.label)}><Icon name={item.icon} />{item.navLabel || item.label}</button>)}</div>)}
        </nav>}
        <div className="sidebar-bottom">
          {!showSystemHub && <button className="nav-item" type="button" onClick={() => { setShowSystemHub(true); setActiveSection('Início'); setNavOpen(false); window.history.pushState({}, '', '/acessos'); }}><Icon name="grid" />Voltar aos acessos</button>}
          <button className="nav-item" type="button" onClick={onLogout}><Icon name="logout" />Sair da conta</button>
        </div>
      </aside>
      <div className="scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />
      <div className="shell-body">
        <header className="topbar">
          <button type="button" className="icon-btn menu-toggle" aria-label="Abrir menu" aria-expanded={navOpen} aria-controls="menu-lateral" onClick={() => setNavOpen(true)}><Icon name="menu" /></button>
          <span className="crumb">{crumb}</span>
          <div className="topbar-actions">
            <span className={`sync-indicator sync-${syncTone(syncStatus)}`} role="status"><span className="sync-dot" aria-hidden="true" />{syncLabel(syncStatus)}</span>
            <button type="button" className="icon-btn" aria-pressed={darkMode} aria-label={darkMode ? 'Usar tema claro' : 'Usar tema escuro'} onClick={() => setDarkMode(value => !value)}><Icon name={darkMode ? 'sun' : 'moon'} /></button>
            <div className="profile-menu" ref={profileRef}><button type="button" className="user-chip" onClick={() => setProfileOpen(value => !value)} aria-expanded={profileOpen} aria-haspopup="true"><span className="avatar" aria-hidden="true">{user?.email?.[0]?.toUpperCase() || 'U'}</span><span className="user-email">{user?.email}</span><Icon name="chevron" size={16} /></button>{profileOpen && <div className="profile-dropdown"><span className="profile-email">{user?.email}</span>{!showSystemHub && <button type="button" onClick={() => { setShowSystemHub(true); setActiveSection('Início'); setProfileOpen(false); window.history.pushState({}, '', '/acessos'); }}><Icon name="grid" size={18} />Voltar aos acessos</button>}<button type="button" onClick={onLogout}><Icon name="logout" size={18} />Sair da conta</button></div>}</div>
          </div>
        </header>
        <main id="conteudo" className="shell-content" tabIndex={-1} ref={mainRef}>
          {(syncStatus === 'error' || syncStatus === 'stale') && !vacationPage && <div className={`notice ${syncStatus === 'error' ? 'notice-error' : 'notice-warn'}`} role={syncStatus === 'error' ? 'alert' : 'status'}><span>{syncStatus === 'error' ? <><strong>Não foi possível sincronizar com o Firebase.</strong> Confira a conexão e tente de novo; o último passo pode não ter sido salvo.</> : <><strong>Os dados podem estar desatualizados.</strong> Não foi possível ler a versão mais recente do Firebase. Recarregue a página para tentar de novo.</>}</span></div>}
          <header className={`page-header ${activeSection === 'Início' && !showSystemHub ? 'page-header-hero' : ['Importação', 'Processamento', 'Checklist', 'Relatórios', 'Ocorrências', 'Cadastros', 'Firebase'].includes(activeSection) && !showSystemHub ? 'page-header-slim' : activeSection === 'Férias' && !showSystemHub ? 'page-header-quiet' : ''}`}><div><h1>{pageTitle}</h1>{pageIntro && <p>{pageIntro}</p>}</div>{activeSection !== 'Início' || showSystemHub ? <hr className="road-line" aria-hidden="true" /> : null}</header>
          {showSystemHub && <SystemHub user={user} permissions={systemPermissions} onOpen={system => { setShowSystemHub(false); setActiveSection(system === 'ferias' ? 'Férias' : 'Início'); window.history.pushState({}, '', system === 'ferias' ? '/ferias' : '/jornada'); }} />}
          {!showSystemHub && <>
            {activeSection === 'Início' && <section className="quick-grid" aria-label="Rotina do dia"><button type="button" className="quick-card" onClick={() => goTo('Importação')}><span className="quick-icon"><Icon name="upload" /></span><span><strong>1. Importar o dia</strong><small>Planilhas de ponto, escala e rastreador</small></span><Icon name="arrow" size={18} className="quick-arrow" /></button><button type="button" className="quick-card" onClick={() => goTo('Checklist')}><span className="quick-icon"><Icon name="check" /></span><span><strong>2. Conferir o checklist</strong><small>Validações e pendências da jornada</small></span><Icon name="arrow" size={18} className="quick-arrow" /></button><button type="button" className="quick-card" onClick={() => goTo('Relatórios')}><span className="quick-icon"><Icon name="chart" /></span><span><strong>3. Consultar relatórios</strong><small>HE.1, HE.2, HE.3, inter e intrajornada</small></span><Icon name="arrow" size={18} className="quick-arrow" /></button></section>}
            {activeSection === 'Férias' && canAccessSystem(user?.email, 'ferias', systemPermissions) && <FeriasPanel user={user} motoristas={motoristas} />}
            {activeSection === 'Acessos' && user?.email?.toLowerCase() === 'operacional4@transpinho.com' && <AccessManager user={user} />}
            {activeSection === 'Importação' && <ImportacaoPanel draft={importDraft} onDraftChange={setImportDraft} onProcess={handleImportComplete} />}
            {activeSection === 'Checklist' && <ChecklistHistory liveData={liveData} />}
            {activeSection === 'Processamento' && <ProcessingPanel items={liveData?.items} />}
            {activeSection === 'Relatórios' && <ReportsPanel items={liveData?.items} snapshots={liveData?.snapshots} motoristas={motoristas} checklistDetails={checklistDetails} />}
            {activeSection === 'Cadastros' && <><MergeDriversPanel drivers={motoristas} acceptedPairs={acceptedDuplicatePairs} /><RegistersPanel items={liveData?.items} drivers={motoristas} acceptedPairs={acceptedDuplicatePairs} onDeleted={deletedId => setMotoristas(current => current.filter(driver => driver.id !== deletedId))} /></>}
            {activeSection === 'Firebase' && <MigrationPanel onMigrated={snapshot => dashboardData?.items !== snapshot.items && window.dispatchEvent(new CustomEvent('jornada360:data-updated', { detail: snapshot }))} />}
            {activeSection === 'Início' && <InicioDashboard snapshots={liveData?.snapshots || []} eventos={eventos} motoristas={motoristas} onGoToImport={() => goTo('Importação')} />}
            {activeSection === 'Ocorrências' && <OcorrenciasPanel />}
          </>}
        </main>
      </div>
      {!showSystemHub && bottomItems.length > 0 && <nav className="bottom-nav" aria-label="Atalhos">{bottomItems.map(item => <button key={item.label} type="button" className={`bottom-nav-item ${activeSection === item.label ? 'active' : ''}`} aria-current={activeSection === item.label ? 'page' : undefined} onClick={() => goTo(item.label)}><Icon name={item.icon} />{item.navLabel || item.label}</button>)}<button type="button" className="bottom-nav-item" onClick={() => setNavOpen(true)} aria-expanded={navOpen} aria-controls="menu-lateral"><Icon name="menu" />Menu</button></nav>}
    </div>
  );
}
