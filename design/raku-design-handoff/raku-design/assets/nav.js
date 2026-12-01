// Raku header: Shop mega menu (desktop) + slide-in menu (mobile).
// Both open and close through a CSS class (is-open), not the hidden attribute, so they can animate out too.
(() => {
  const hdr = document.querySelector('.site-header');
  const btn = document.querySelector('[aria-controls="mega-shop"]');
  const mega = document.getElementById('mega-shop');
  mega.hidden = false;
  const megaOpen = () => mega.classList.contains('is-open');
  const setMega = open => {
    btn.setAttribute('aria-expanded', String(open));
    mega.classList.toggle('is-open', open);
    hdr.classList.toggle('menu-open', open);
  };
  btn.addEventListener('click', () => setMega(!megaOpen()));
  // hover opens via CSS (mouse only); keep the header solid while the pointer is over the menu.
  // touch fires fake enter/leave pairs, so it is ignored here
  const item = btn.closest('.has-mega');
  item.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hdr.classList.add('menu-open'); });
  item.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !megaOpen()) hdr.classList.remove('menu-open'); });
  document.addEventListener('click', e => { if (megaOpen() && !item.contains(e.target)) setMega(false); });

  const mnav = document.getElementById('mnav');
  mnav.hidden = false;
  const openBtn = document.querySelector('.site-header .menu');
  const closeBtn = document.getElementById('mnav-close');
  const mnavOpen = () => mnav.classList.contains('is-open');
  const setMnav = open => {
    mnav.classList.toggle('is-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    (open ? closeBtn : openBtn).focus();
  };
  openBtn.addEventListener('click', () => setMnav(true));
  closeBtn.addEventListener('click', () => setMnav(false));
  mnav.addEventListener('click', e => { if (e.target === mnav) setMnav(false); });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (megaOpen()) { setMega(false); btn.focus(); }
    if (mnavOpen()) setMnav(false);
  });
})();

// pages with a full-bleed hero: header floats over it, turns solid once the hero scrolls away
(() => {
  const hdr = document.querySelector('.site-header.over'), hero = document.querySelector('.hero');
  if (!hdr || !hero) return;
  new IntersectionObserver(([e]) => hdr.classList.toggle('solid', !e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' }).observe(hero);
})();
