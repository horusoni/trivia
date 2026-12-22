// Ícones próprios, em traço, desenhados sobre a mesma ideia: lentes e órbitas.
export const ICONS = {
  lente: ['Lente', '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="7"/><path d="M24 7v10M24 31v10"/>'],
  codigo: ['Código', '<path d="M17 12 6 24l11 12M31 12l11 12-11 12"/><circle cx="24" cy="24" r="3"/>'],
  camadas: ['Camadas', '<path d="m24 7 18 9-18 9-18-9zM6 24l18 9 18-9M6 32l18 9 18-9"/>'],
  ciclo: ['Ciclo', '<path d="M40 20A17 17 0 0 0 9 16M8 28a17 17 0 0 0 31 4"/><path d="M9 7v9h9M39 41v-9h-9"/>'],
  elos: ['Elos', '<circle cx="17" cy="24" r="11"/><circle cx="31" cy="24" r="11"/>'],
  prisma: ['Prisma', '<path d="M24 8 42 39H6zM24 8v31M2 27l14-3M32 24l14 5"/>'],
  estrutura: ['Estrutura', '<rect x="7" y="8" width="34" height="13"/><rect x="7" y="27" width="34" height="13"/><path d="M14 14.5h.1M14 33.5h.1M24 14.5h11M24 33.5h11"/>'],
  bussola: ['Bússola', '<circle cx="24" cy="24" r="17"/><path d="m31 17-4.5 9.5L17 31l4.5-9.5z"/>'],
  orbita: ['Órbita', '<circle cx="24" cy="24" r="4"/><ellipse cx="24" cy="24" rx="19" ry="8"/><ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="19" ry="8" transform="rotate(120 24 24)"/>'],
  escudo: ['Escudo', '<path d="M24 6 40 12v12c0 9-7 15-16 18C15 39 8 33 8 24V12z"/><circle cx="24" cy="23" r="5"/>'],
  sinal: ['Sinal', '<path d="M8 40V28M19 40V20M30 40V13M41 40V7"/>'],
  nuvem: ['Nuvem', '<path d="M14 37a9 9 0 0 1-1-18 12 12 0 0 1 23 2 8 8 0 0 1-1 16z"/>'],
};

export const iconSvg = (name) =>
  `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(Object.hasOwn(ICONS, name) ? ICONS[name] : ICONS.lente)[1]}</svg>`;
