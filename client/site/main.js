import './site.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const root = document.documentElement;
const $$ = (selector) => [...document.querySelectorAll(selector)];
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;

// Menu
const toggle = document.querySelector('[data-menu-toggle]');
const menu = document.querySelector('[data-menu]');
const main = document.querySelector('main');
const setMenu = (open) => {
  toggle.setAttribute('aria-expanded', String(open));
  root.classList.toggle('menu-open', open);
  main.inert = open;
};
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', (e) => e.target.closest('a') && setMenu(false));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); toggle.focus(); }
});
matchMedia('(min-width: 821px)').addEventListener('change', () => setMenu(false));

// O topo ganha fundo depois da abertura, para não cobrir a escultura
const top = document.querySelector('[data-top]');
const onScroll = () => top.classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Luz que acompanha o cursor sobre cartões e áreas
if (matchMedia('(hover: hover)').matches) {
  for (const el of $$('[data-glow]')) {
    el.addEventListener('pointermove', (e) => {
      const box = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - box.left}px`);
      el.style.setProperty('--my', `${e.clientY - box.top}px`);
      el.style.setProperty('--px', ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
      el.style.setProperty('--py', ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
    }, { passive: true });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--px', 0); el.style.setProperty('--py', 0); });
  }
}

const stage = document.querySelector('[data-stage-root]');

// Sem movimento ou sem WebGL, o palco mostra a imagem da escultura.
const usePoster = () => root.classList.add('poster');

if (motion) {
  // Só aqui as seções ganham altura extra e rolagem controlada.
  root.classList.add('motion');
  gsap.registerPlugin(ScrollTrigger);

  for (const el of $$('[data-reveal]')) {
    gsap.from(el, { autoAlpha: 0, y: 36, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  }

  for (const el of $$('[data-words]')) {
    const words = el.textContent.trim().split(/\s+/).map((word) => Object.assign(document.createElement('span'), { textContent: word }));
    el.replaceChildren(...words.flatMap((word) => [word, ' ']));
    gsap.fromTo(words, { opacity: 0.16 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 48%', scrub: true } });
  }

  const hero = document.querySelector('.hero');
  if (hero) {
    // O texto da abertura sai de cena enquanto as lâminas se abrem.
    gsap.to(hero.children, { opacity: 0, y: -60, ease: 'none', immediateRender: false, scrollTrigger: { trigger: hero, start: '12% top', end: '62% top', scrub: true } });
  }

  const steps = $$('[data-step]');
  const concept = document.querySelector('[data-stage="concept"]');
  if (concept) {
    ScrollTrigger.create({
      trigger: concept, start: 'top top', end: 'bottom bottom',
      onUpdate: ({ progress }) => {
        const active = Math.min(steps.length - 1, Math.round(progress * (steps.length - 1)));
        steps.forEach((el, i) => el.classList.toggle('on', i === active));
      },
    });
  }

  const philo = document.querySelector('[data-stage="philosophy"]');
  if (philo) {
    const scrollTrigger = { trigger: philo, start: 'top 60%', end: 'bottom bottom', scrub: 0.6 };
    gsap.utils.toArray('[data-word]').forEach((word, i) => {
      gsap.fromTo(word, { xPercent: i % 2 ? 22 : -22 }, { xPercent: 0, ease: 'none', scrollTrigger });
      gsap.fromTo(word, { opacity: 0.08 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: philo, start: `top+=${i * 24}% 50%`, end: `top+=${i * 24 + 26}% 50%`, scrub: true } });
    });
  }

  if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }));
  document.fonts?.ready.then(() => ScrollTrigger.refresh());

  if (stage) {
    import('./sculpture.js')
      .then(({ createSculpture }) => createSculpture(stage, { onReady: () => root.classList.add('gl'), onFail: usePoster }))
      .catch(usePoster);
  }
} else {
  usePoster();
}
