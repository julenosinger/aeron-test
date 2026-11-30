const paths = {
 logo:'M3 19 12 4l9 15M7 15h10m-7 4 2-4 2 4',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 spark:'m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Z',
 chat:'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-4A8.5 8.5 0 1 1 21 11.5Z',
 search:'M21 21l-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
 radar:'M12 12 20 4M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5',
 radio:'M12 12h.01M8.5 8.5a5 5 0 0 0 0 7m7-7a5 5 0 0 1 0 7m-10-10a9 9 0 0 0 0 13m13-13a9 9 0 0 1 0 13',
 network:'M9 3h6v6H9zM3 15h6v6H3zM15 15h6v6h-6zM12 9v3m-6 3v-3h12v3',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-4 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5 0h.01',
 chart:'M3 3v18h18M7 15l5-5 4 3 5-7',
 wave:'M2 12h4l3-7 4 14 3-7h6',
 layers:'m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
 star:'m12 3 3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1 3-6Z',
 file:'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h7',
 pie:'M12 3v9h9a9 9 0 1 1-9-9Z M16 3a7 7 0 0 1 5 5h-5Z',
 wallet:'M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7m18 6h-5v4h5',
 shield:'M12 22s7-4 7-10V5l-7-3-7 3v7c0 6 7 10 7 10Zm-3-10 2 2 4-4',
 settings:'M12 3v3m0 12v3M3 12h3m12 0h3M6 6l2 2m8 8 2 2M6 18l2-2m8-8 2-2m0 4a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z',
 menu:'M4 6h16M4 12h16M4 18h16',
 panel:'M3 4h18v16H3zM9 4v16',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2m12-7a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
 moon:'M20 15A8 8 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z',
};
/** @typedef {keyof typeof paths} IconName */
/** @param {IconName} name */
export function icon(name) {
 return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
}
