(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'hailmary:theme';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const stored = () => { try { return localStorage.getItem(key); } catch { return null; } };
  const setTheme = mode => {
    root.dataset.theme = mode;
    const button = document.getElementById('guide-theme-toggle');
    if (button) { button.textContent = mode === 'dark' ? 'Light theme' : 'Dark theme'; button.setAttribute('aria-label', `Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`); }
  };
  const initial = () => { const saved = stored(); setTheme(saved === 'light' || saved === 'dark' ? saved : system.matches ? 'dark' : 'light'); };
  initial();
  window.addEventListener('storage', event => { if (event.key === key || event.key === null) initial(); });
  system.addEventListener('change', () => { if (!stored()) initial(); });
  const start = () => {
    const header = document.querySelector('.guide-platform-header');
    const port = document.querySelector('.guide-scrollport');
    const menu = document.querySelector('.sidenav');
    const toggle = document.getElementById('guide-topics-toggle');
    const close = menu.querySelector('[data-guide-menu-close]');
    const backdrop = document.querySelector('.guide-backdrop');
    const themeButton = document.getElementById('guide-theme-toggle');
    const links = [...menu.querySelectorAll('a[href^="#"]')];
    const sections = [...port.querySelectorAll('.sec, .doc-section, .guide-topic-note')];
    let opened = false;
    let scrollFrame = 0;
    const headerSize = () => root.style.setProperty('--guide-header-height', `${header.getBoundingClientRect().height}px`);
    new ResizeObserver(headerSize).observe(header);
    headerSize();
    const closeMenu = (restore = true) => {
      opened = false; menu.hidden = true; menu.inert = true; menu.classList.remove('open'); backdrop.hidden = true;
      header.inert = false; port.inert = false; toggle.setAttribute('aria-expanded', 'false');
      if (restore) toggle.focus();
    };
    const openMenu = () => {
      opened = true; menu.hidden = false; menu.inert = false; menu.classList.add('open'); backdrop.hidden = false;
      header.inert = true; port.inert = true; toggle.setAttribute('aria-expanded', 'true'); close.focus();
    };
    menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-modal', 'true'); menu.setAttribute('aria-label', 'Guide topics');
    menu.hidden = true; menu.inert = true; root.classList.add('guide-enhanced');
    toggle.addEventListener('click', openMenu);
    close.addEventListener('click', () => closeMenu());
    backdrop.addEventListener('click', () => closeMenu());
    document.addEventListener('keydown', event => {
      if (!opened) return;
      if (event.key === 'Escape') { event.preventDefault(); closeMenu(); return; }
      if (event.key !== 'Tab') return;
      const controls = [...menu.querySelectorAll('button,a[href],input,select,textarea,[tabindex]')].filter(element => !element.disabled && element.tabIndex >= 0 && element.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    const hashTarget = () => { try { const target = document.getElementById(decodeURIComponent(location.hash.slice(1))); return target?.dataset.guideAnchorFor ? document.getElementById(target.dataset.guideAnchorFor) : target; } catch { return null; } };
    const alignHash = focus => {
      const target = hashTarget();
      if (target && port.contains(target)) { target.scrollIntoView({ block: 'start', behavior: 'instant' }); if (focus) { target.tabIndex = -1; target.focus({ preventScroll: true }); } }
    };
    const updateActive = () => {
      scrollFrame = 0;
      const top = port.getBoundingClientRect().top + 80;
      let current = '';
      for (const section of sections) if (section.getBoundingClientRect().top <= top) current = section.id;
      if (port.scrollTop + port.clientHeight >= port.scrollHeight - 2 && sections.length) current = sections[sections.length - 1].id;
      const alias = document.getElementById(location.hash.slice(1));
      if (alias?.dataset.guideAnchorFor === current) current = alias.id;
      for (const link of links) { const active = link.hash === `#${current}`; link.classList.toggle('active', active); if (active) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current'); }
    };
    port.addEventListener('scroll', () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateActive); }, { passive: true });
    for (const link of links) link.addEventListener('click', () => { closeMenu(false); requestAnimationFrame(() => { alignHash(true); updateActive(); }); });
    window.addEventListener('hashchange', () => { alignHash(false); updateActive(); });
    themeButton.addEventListener('click', () => { const mode = root.dataset.theme === 'dark' ? 'light' : 'dark'; setTheme(mode); try { localStorage.setItem(key, mode); } catch { return; } });
    setTheme(root.dataset.theme);
    for (const table of port.querySelectorAll('table')) {
      const wrapper = document.createElement('div'); wrapper.className = 'guide-table-scroll'; wrapper.tabIndex = 0; wrapper.setAttribute('role', 'region'); wrapper.setAttribute('aria-label', 'Scrollable guide table'); table.before(wrapper); wrapper.append(table);
    }
    for (const pre of port.querySelectorAll('pre')) {
      const panel = pre.closest('.code-body, .branch-vis, .sandbox-res-body') || pre; panel.classList.add('guide-code-scroll'); panel.tabIndex = 0; panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', 'Scrollable code example');
    }
    for (const sandbox of port.querySelectorAll('.sandbox')) {
      sandbox.querySelector('.sandbox-method')?.setAttribute('aria-label', 'HTTP method');
      sandbox.querySelector('.sandbox-url')?.setAttribute('aria-label', 'Request URL');
      sandbox.querySelector('.sandbox-input')?.setAttribute('aria-label', sandbox.dataset.hasTests === 'true' ? 'Example response tests' : 'JSON request body');
    }
    requestAnimationFrame(() => { alignHash(false); updateActive(); });
    document.fonts.ready.then(() => { headerSize(); alignHash(false); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
