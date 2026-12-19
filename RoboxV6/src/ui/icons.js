const svg = (inner, viewBox = '0 0 24 24', cls = 'ui-icon') =>
  `<svg class="${cls}" viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const ICONS = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>'),
  cameraReset: svg('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  soundOn: svg('<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'),
  soundOff: svg('<path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  chapters: svg('<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  play: svg('<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>'),
  step: svg('<polygon points="5 5 14 12 5 19 5 5" fill="currentColor" stroke="none"/><rect x="16" y="5" width="3" height="14" rx="1" fill="currentColor" stroke="none"/>'),
  stop: svg('<rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" stroke="none"/>'),
  hint: svg('<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>'),
  lesson: svg('<path d="M2 8.5 12 4l10 4.5-10 4.5L2 8.5z"/><path d="M6 10.5v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>'),
  close: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  arrowUpRight: svg('<path d="M7 17 17 7"/><path d="M8 7h9v9"/>'),
  arrowRight: svg('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  check: svg('<path d="m5 12 5 5L20 7"/>'),
  wrench: svg('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'),
  sparkle: svg('<path d="m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"/>'),
  returnIcon: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a4 4 0 0 1 0 8h-3"/>')
};

/**
 * Custom expressive WALL-E-style binocular Robox head SVG for the top-left Assistant FAB.
 * Moods: 'idle' | 'happy' | 'curious' | 'error'
 */
export function roboxHeadSvg(mood = 'idle') {
  const iris =
    mood === 'error' ? '#f87171' : mood === 'happy' ? '#34d399' : mood === 'curious' ? '#fbbf24' : '#38bdf8';
  const leftTilt = mood === 'curious' ? 'rotate(-8 17 18)' : mood === 'error' ? 'rotate(10 17 18)' : 'rotate(-4 17 18)';
  const rightTilt = mood === 'curious' ? 'rotate(12 31 18)' : mood === 'error' ? 'rotate(-10 31 18)' : 'rotate(4 31 18)';
  const pupilScale = mood === 'happy' ? 'ry="2.2"' : 'ry="3.6"';

  return `<svg class="robox-head-svg" viewBox="0 0 48 40" fill="none" aria-hidden="true">
    <rect x="21" y="26" width="6" height="9" rx="2" fill="#5b6670" stroke="#2c353d" stroke-width="2"/>
    <path d="M16 34h16" stroke="#2c353d" stroke-width="2.5" stroke-linecap="round"/>
    <g transform="${leftTilt}">
      <rect x="6" y="10" width="18" height="15" rx="6" fill="#e6b64c" stroke="#2c353d" stroke-width="2.2"/>
      <ellipse cx="15" cy="17.5" rx="5.2" ry="5" fill="#1e293b"/>
      <ellipse cx="15" cy="17.5" rx="3.2" ${pupilScale} fill="${iris}"/>
      <circle cx="13.5" cy="15.8" r="1.1" fill="#ffffff"/>
    </g>
    <g transform="${rightTilt}">
      <rect x="24" y="10" width="18" height="15" rx="6" fill="#e6b64c" stroke="#2c353d" stroke-width="2.2"/>
      <ellipse cx="33" cy="17.5" rx="5.2" ry="5" fill="#1e293b"/>
      <ellipse cx="33" cy="17.5" rx="3.2" ${pupilScale} fill="${iris}"/>
      <circle cx="31.5" cy="15.8" r="1.1" fill="#ffffff"/>
    </g>
    <rect x="21.5" y="14.5" width="5" height="5" rx="1.5" fill="#64748b" stroke="#2c353d" stroke-width="1.6"/>
  </svg>`;
}
