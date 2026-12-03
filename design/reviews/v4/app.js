const root = document.documentElement;
const toggle = document.querySelector('#time-toggle');
const params = new URLSearchParams(location.search);
let saved;
try { saved = localStorage.getItem('tm-v4-time'); } catch { /* optional storage */ }
const hour = new Date().getHours();
const valid = value => value === 'day' || value === 'night';
function setTime(time) {
  root.dataset.time = time;
  const night = time === 'night';
  toggle.setAttribute('aria-label', `${night ? 'Night' : 'Day'} theme: switch to ${night ? 'day' : 'night'}`);
  toggle.title = `Show ${night ? 'day' : 'night'} mood`;
  toggle.setAttribute('aria-pressed', String(night));
  document.querySelector('#time-label').textContent = night ? 'Night' : 'Day';
  document.querySelector('.sun-icon').textContent = night ? '☾' : '☼';
  document.querySelectorAll('.painted-globe').forEach(img => { img.src = `assets/globe-${time}.svg`; });
  document.querySelectorAll('.paper-cloud').forEach(img => { img.src = `assets/cloud-${time}.svg`; });
  document.querySelectorAll('.painted-atlas').forEach(img => { img.src = `assets/atlas-${time}.svg`; });
  document.querySelectorAll('.theme-name').forEach(el => { el.textContent = time.toUpperCase(); });
  document.querySelector('#after-image').src = `assets/after-${time}.webp`;
  document.querySelector('#after-image').alt = `After: V4 ${time} mood with paper sky and painted globe`;
  document.querySelector('meta[name="theme-color"]').content = night ? '#17243b' : '#ece3da';
}
setTime(valid(params.get('time')) ? params.get('time') : valid(saved) ? saved : hour >= 7 && hour < 19 ? 'day' : 'night');
toggle.addEventListener('click', () => {
  const time = root.dataset.time === 'day' ? 'night' : 'day';
  setTime(time);
  try { localStorage.setItem('tm-v4-time', time); } catch { /* works without storage */ }
  // The shared review starts with ?time=day. Keep the URL in sync so reloading
  // after a manual switch cannot let the stale query override that choice.
  const url = new URL(location.href);
  url.searchParams.set('time', time);
  history.replaceState(null, '', url);
});
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let queued = false;
addEventListener('scroll', () => {
  if (queued || reduced.matches) return;
  queued = true;
  requestAnimationFrame(() => {
    root.style.setProperty('--parallax', `${Math.min(scrollY, 850) * .055}px`);
    queued = false;
  });
}, { passive: true });
