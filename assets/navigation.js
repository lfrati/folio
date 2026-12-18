// Table of contents: mark the heading nearest the top of the viewport as current.
(function () {
  const entries = [...document.querySelectorAll('.toc a[href^="#"]')]
    .map(link => ({ link, heading: document.getElementById(link.getAttribute('href').slice(1)) }))
    .filter(entry => entry.heading);
  if (!entries.length) return;
  let current;
  function update() {
    // Headings are in reading order. Only touch the two links that changed.
    let lo = 0, hi = entries.length;
    while (lo + 1 < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (entries[mid].heading.getBoundingClientRect().top <= 80) lo = mid;
      else hi = mid;
    }
    if (current === entries[lo].link) return;
    current?.classList.remove('current');
    current?.removeAttribute('aria-current');
    current = entries[lo].link;
    current.classList.add('current');
    current.setAttribute('aria-current', 'location');
  }
  document.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// Remember the exact occurrence of an internal link. Several links can lead to
// the same destination, and a wrapped link can be followed from different lines.
(function () {
  // Keep the source position with its history entry. Retaining a chain of
  // jumps here would keep every discarded entry and its DOM nodes alive.
  let sequence = 0, current = history.state?.folioJump, pending, highlight;
  function remember(jump) {
    history.replaceState({ ...history.state, folioJump: jump }, '');
    current = jump;
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    let url, id;
    try {
      url = new URL(link.getAttribute('href'), document.baseURI);
      if (!url.hash || url.href.split('#')[0] !== location.href.split('#')[0]) return;
      id = decodeURIComponent(url.hash.slice(1));
    } catch { return; }
    if (!document.getElementById(id)) return;
    const rects = [...link.getClientRects()];
    if (!rects.length) return;
    const line = Math.max(0, rects.findIndex(r => event.detail && r.top <= event.clientY && event.clientY <= r.bottom));
    // The standalone document has a stable link order, even after reflow.
    const source = Array.prototype.indexOf.call(document.links, link);
    if (source < 0) return;
    const jump = { key: `${performance.timeOrigin}:${++sequence}`, parent: current?.key,
      from: location.href, to: url.href, source, line,
      top: rects[line].top, x: scrollX, y: scrollY, keyboard: event.detail === 0 };
    if (jump.to === jump.from) {
      // Following the same fragment again scrolls but creates no history entry.
      history.pushState(history.state, '');
      remember(jump);
    } else pending = jump;
  });
  window.addEventListener('hashchange', event => {
    if (pending && pending.from === event.oldURL && pending.to === event.newURL && pending.to === location.href) {
      remember(pending);
    }
    pending = null;
  });

  function restore({ source, to, line, top, x, y, keyboard }) {
    const link = document.links[source];
    if (!link || link.href !== to) return;
    const rects = link.getClientRects();
    if (!rects.length) return;
    const r = rects[Math.min(line, rects.length - 1)];
    const toc = link.closest('.toc');
    // Keep the source line at the same viewport height, even after reflow.
    const lineTop = toc ? r.top : scrollY + r.top;
    window.scrollTo({ left: x, top: toc ? y : lineTop - top, behavior: 'instant' });
    if (keyboard) link.focus({ preventScroll: true });

    const block = link.closest('.sn-note, p, li, td, th, h1, h2, h3, figcaption, pre') || link.parentElement;
    const column = block.getBoundingClientRect();
    const height = parseFloat(getComputedStyle(link).lineHeight) || r.height;
    const mark = document.createElement('div');
    mark.className = 'folio-return-line';
    mark.setAttribute('aria-hidden', 'true');
    Object.assign(mark.style, {
      position: toc ? 'fixed' : 'absolute',
      left: (column.left + (toc ? 0 : scrollX)) + 'px',
      top: (lineTop + (r.height - height) / 2) + 'px',
      width: column.width + 'px', height: height + 'px',
    });
    document.body.append(mark);
    highlight = mark;
    setTimeout(() => mark.remove(), 1600);
  }

  window.addEventListener('popstate', () => {
    highlight?.remove();
    const jump = current;
    current = history.state?.folioJump;
    // Only the reverse traversal of this particular jump is a return.
    if (!jump || pending || current?.key !== jump.parent || location.href !== jump.from) return;
    requestAnimationFrame(() => {
      if (current?.key === jump.parent && location.href === jump.from) restore(jump);
    });
  });
})();

// Cross-reference previews: references, citations and math symbols share a single popup.
(function () {
  const symbol = 'main [data-folio-symbol][tabindex]';
  const triggers = `${symbol}, main a:is(.ref, .cite)[href^="#"]:not(.bad)`;
  let tooltipId = 'folio-symbol-tooltip';
  while (document.getElementById(tooltipId)) tooltipId += '-';
  let pop, anchor, description, timer;
  const cancel = () => clearTimeout(timer);
  function hide() {
    cancel();
    if (pop?.id === tooltipId) {
      if (description === null) anchor.removeAttribute('aria-describedby');
      else anchor.setAttribute('aria-describedby', description);
    }
    pop?.remove();
    pop = anchor = null;
  }
  function leave() {
    cancel();
    timer = setTimeout(hide, 150);
  }
  // a block inside `::: ai` or `::: wip` keeps its marking when shown on its own
  function marked(target, copy) {
    const block = target.closest('.ai, .wip');
    if (!block || block === target) return copy;
    const shell = block.cloneNode(false);
    shell.removeAttribute('id');
    const label = block.querySelector(':scope > .ai-label');
    if (label) shell.append(label.cloneNode(true));
    shell.append(copy);
    return shell;
  }
  function show(el) {
    if (el === anchor) return cancel();
    if (!el.isConnected) return;
    hide();
    const definition = el.matches(symbol);
    const id = definition ? el.dataset.folioSymbol : el.getAttribute('href').slice(1);
    const target = document.getElementById(id);
    const content = definition ? target?.content?.firstElementChild : target;
    if (!content) return;
    anchor = el;
    pop = document.createElement('div');
    pop.className = 'preview';
    const copy = content.cloneNode(true);
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    copy.querySelectorAll('[data-folio-symbol]').forEach(el => el.removeAttribute('tabindex'));
    pop.appendChild(marked(target, copy));
    if (definition) {
      pop.classList.add('folio-def-preview');
      pop.setAttribute('role', 'tooltip');
      pop.id = tooltipId;
      description = anchor.getAttribute('aria-describedby');
      anchor.setAttribute('aria-describedby', description ? `${description} ${tooltipId}` : tooltipId);
    }
    pop.addEventListener('pointerenter', cancel);
    pop.addEventListener('pointerleave', leave);
    document.body.appendChild(pop);
    // below the link if there is room, else above, else as low as fits; always inside the viewport
    const r = anchor.getBoundingClientRect(), gap = 6;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    let top = r.bottom + gap;
    if (top + h > window.innerHeight - gap) top = r.top - gap - h >= 0 ? r.top - gap - h : Math.max(gap, window.innerHeight - h - gap);
    const left = Math.max(gap, Math.min(r.left, window.innerWidth - w - gap));
    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;
  }
  // Only the explicit inline spans participate. Leave ordinary math untouched.
  for (const el of document.querySelectorAll('main [data-folio-symbol]')) {
    const target = document.getElementById(el.dataset.folioSymbol);
    if (target instanceof HTMLTemplateElement && !el.closest('a, button')) el.tabIndex = 0;
  }
  // Delegate once per document. Crossing a nested KaTeX span isn't a new hover.
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest(triggers);
    if (!el || el.contains(e.relatedTarget)) return;
    cancel();
    timer = setTimeout(() => show(el), 120);
  });
  document.addEventListener('pointerout', e => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest(triggers);
    if (el && !el.contains(e.relatedTarget)) leave();
  });
  document.addEventListener('focusin', e => {
    const el = e.target;
    // Let Tab finish scrolling the focused symbol into view before positioning.
    if (el.matches(symbol)) requestAnimationFrame(() => { if (el.matches(':focus-visible')) show(el); });
  });
  document.addEventListener('focusout', e => { if (anchor === e.target) hide(); });
  document.addEventListener('click', e => {
    const el = e.target.closest(symbol);
    if (el) show(el);
    else if (e.target.closest('a')) hide();
  });
  document.addEventListener('pointerdown', e => {
    if (pop && !pop.contains(e.target) && !anchor.contains(e.target)) hide();
  });
  document.addEventListener('scroll', hide, { passive: true });
  window.addEventListener('resize', hide);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
})();
