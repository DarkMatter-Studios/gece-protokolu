// Icons use an integer grid, including the controls on the puzzle pieces.
(function (R) {
  const paths = {
    flag: 'M2 1h2v1h6v1h5v8h-5v-1H4v5H2z',
    sound:
      'M1 6h3V5h1V4h1V3h1V2h2v12H7v-1H6v-1H5v-1H4v-1H1zM10 5h2v1h1v4h-1v1h-2V9h1V7h-1zM12 2h2v2h1v2h1v4h-1v2h-1v2h-2v-3h1V9h1V7h-1V5h-1z',
    mute: 'M1 6h3V5h1V4h1V3h1V2h2v12H7v-1H6v-1H5v-1H4v-1H1zM10 5h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
    down: 'M2 5h3v2h6V5h3v2h-2v2h-2v2H6V9H4V7H2z',
    up: 'M2 11h3V9h6v2h3V9h-2V7h-2V5H6v2H4v2H2z',
    target:
      'M1 4h2V2h3V1h3v2H6v1H4v2H3v5h2v2h6v-2h2V8h2v4h-2v2h-2v1H5v-1H3v-2H1zM6 6h2v2h2v2H6zM8 6h2V3h2V1h2v2h2v2h-2v1h-3v2H8z',
    bulb: 'M5 1h6v1h2v2h1v4h-2v2h-2v1H6v-1H4V8H2V4h1V2h2zM6 12h4v2H9v1H7v-1H6z',
    expand: 'M1 1h6v2H3v4H1zM9 1h6v6h-2V3H9zM1 9h2v4h4v2H1zM13 9h2v6H9v-2h4z',
    blocks: 'M1 2h3V1h3v1h4v3H8v1H5V5H1zM4 7h3v1h3V7h5v3h-4v1H8v-1H4zM1 12h5v1h3v-1h3v3H1z',
    code: 'M0 7h2V5h2V3h2v3H4v1H3v2h1v1h2v3H4v-2H2V9H0zM16 7h-2V5h-2V3h-2v3h2v1h1v2h-1v1h-2v3h2v-2h2V9h2zM8 1h2v5H9v5H8v4H6v-5h1V5h1z',
    undo: 'M1 6h2V4h2V2h2v3h5v1h2v2h1v4h-2v2H8v-2h4V8H7v3H5V9H3V8H1z',
    trash: 'M2 3h4V1h4v2h4v2H2zM4 6h2v7h1V6h2v7h1V6h2v9H4z',
    close: 'M2 2h3v2h2v2h2V4h2V2h3v3h-2v2h-2v2h2v2h2v3h-3v-2H9v-2H7v2H5v2H2v-3h2V9h2V7H4V5H2z',
    play: 'M3 1h2v1h2v2h3v1h2v2h2v2h-2v2h-2v1H7v2H5v1H3z',
    step: 'M1 2h2v1h2v2h2v1h2v1h1v2H9v1H7v1H5v2H3v1H1zM12 2h3v12h-3z',
    reset: 'M1 2h2v2h2V2h2V1h5v2h2v2h1v6h-1v2h-2v2H5v-2H3v-2H2V9h2v2h2v2h5v-2h2V6h-2V4H7v1H5v1h3v2H1z',
    stop: 'M2 2h12v12H2z',
    move_forward: 'M1 6h8V2h2v2h2v2h2v4h-2v2h-2v2H9v-4H1z',
    collect:
      'M7 0h2v2h2v2h2v2h2v4h-2v2h-2v2H9v2H7v-2H5v-2H3v-2H1V6h2V4h2V2h2zM7 4v2H5v2H3v1h4v4h2V9h4V8h-2V6H9V4z',
    jump_over: 'M1 12h2V8h2V6h2V4h3V2h5v6h-2V6h-3v1H8v1H6v3H4v3H1zM8 12h2v-2h2v2h2v2H8z',
    open_door: 'M2 1h12v14H2zM5 3v10h6V3zM8 7h2v2H8z',
    warm: 'M6 1h2v2h2v2h2v3h2v5h-2v2H9v-4H7v4H4v-2H2V8h2V6h2z',
    cool: 'M7 1h2v5h2V4h2v2h-2v1h4v2h-4v1h2v2h-2v-2H9v5H7v-5H5v2H3v-2h2V9H1V7h4V6H3V4h2v2h2z',
    if: 'M2 1h3v5h5V3h2v2h2v2h2v2h-2v2h-2v2h-2v-3H5v5H2z',
    grip: 'M4 2h3v3H4zM9 2h3v3H9zM4 7h3v3H4zM9 7h3v3H9zM4 12h3v3H4zM9 12h3v3H9z',
    hide: 'M2 7h12v2H2zM5 4h2v2H5zM9 4h2v2H9zM5 10h2v2H5zM9 10h2v2H9z',
    chevRight: 'M5 2h3v2h2v2h2v4h-2v2H8v2H5v-3h2V9h2V7H7V5H5z',
    chevLeft: 'M11 2H8v2H6v2H4v4h2v2h2v2h3v-3H9V9H7V7h2V5h2z',
    user: 'M6 1h4v1h1v4h-1v1H6V6H5V2h1zM3 9h10v1h1v5H2v-5h1z',
    logout: 'M2 2h7v2H4v8h5v2H2zM9 5h2v2h3v2h-3v2H9V9H6V7h3z',
    table: 'M1 2h14v12H1zm2 2v2h10V4zm0 4v2h4V8zm6 0v2h4V8zm-6 3v1h4v-1zm6 0v1h4v-1z',
    download: 'M7 1h2v7h3v2h-2v2H6v-2H4V8h3zM2 13h12v2H2z',
  };
  R.icon = (name) =>
    '<svg class="icon" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="' +
    (paths[name === 'repeat' ? 'reset' : name] || paths.if) +
    '"/></svg>';
  document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = R.icon(el.dataset.icon)));
})(window.Robox);
