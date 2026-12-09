// Ícones de traço (24x24), sem dependências. Sempre decorativos: o rótulo vem do texto ao lado.
const PATHS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h4.5v-5.5h4v5.5h4.5V10',
  upload: 'M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 15v4.5h16V15',
  process: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  check: 'M5 4.5h14v15H5zM8.5 12.2l2.4 2.4 4.6-5',
  chart: 'M4 20V4m0 16h16M8 16v-5m4 5V8m4 8v-3',
  alert: 'M12 4 2.8 19.5h18.4zM12 10v4.5M12 17.2h0',
  users: 'M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3.5 19.5c0-3 2.4-5 5.5-5s5.5 2 5.5 5M16.5 5.2a3 3 0 0 1 0 5.6M18 14.8c1.7.6 2.8 2.1 2.8 4.2',
  cloud: 'M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.2 4.7 4.7 0 0 0 7 18.5z',
  calendar: 'M4 6.5h16V20H4zM4 10.5h16M8.5 3.5v5M15.5 3.5v5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6 6 18',
  logout: 'M10 4.5H5v15h5M14 8l4 4-4 4M18 12H9',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  chevron: 'M7 10l5 5 5-5',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  grid: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z'
};

export function Icon({ name, size = 20, className = '' }) {
  return <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={PATHS[name] || PATHS.grid} /></svg>;
}
