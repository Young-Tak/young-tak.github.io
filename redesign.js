// Young-Tak Kim — editorial redesign. Framework-free; every effect has a static fallback.
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = t => t * t * (3 - 2 * t);

  /* ── Hero arrival ── */
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-ready')));
  setTimeout(() => document.body.classList.add('is-ready'), 400); // if frames are paused (background tab)

  /* ── Decision scale ── */
  const scale = $('#scale');
  if (scale) {
    const input = $('#scale-input');
    const value = $('#scale-value');
    const verdict = $('#scale-verdict');
    const note = $('#scale-note');
    const LOW = 0.30, HIGH = 0.72; // Illustrative boundaries, as in the research story figure.
    const zones = {
      out: ['Rule out.', 'A low score can support ruling disease out.', 'rule-out range'],
      gray: ['“I don’t know.”', 'Gray zone. The case goes to a clinician for review.', 'gray zone: clinician review'],
      in: ['Rule in.', 'A high score can support ruling disease in.', 'rule-in range']
    };
    let auto = 0;
    const render = p => {
      const zone = p < LOW ? 'out' : p > HIGH ? 'in' : 'gray';
      scale.style.setProperty('--p', p.toFixed(4));
      value.textContent = p.toFixed(2);
      if (scale.dataset.zone !== zone || !render.done) {
        scale.dataset.zone = zone;
        verdict.textContent = zones[zone][0];
        note.textContent = zones[zone][1];
        render.done = true;
      }
      input.setAttribute('aria-valuetext', p.toFixed(2) + ', ' + zones[zone][2]);
    };
    const stopAuto = () => { cancelAnimationFrame(auto); auto = 0; scale.classList.remove('is-auto'); };
    input.addEventListener('input', () => { stopAuto(); render(Number(input.value)); });
    ['pointerdown', 'keydown'].forEach(type => input.addEventListener(type, stopAuto));
    render(Number(input.value));

    // One guided pass through the three answers, then the reader takes over.
    const stops = [[0, .54], [1500, .54], [2500, .12], [3700, .12], [4900, .88], [6100, .88], [7300, .54]];
    const play = () => {
      if (reduce.matches) return;
      scale.classList.add('is-auto');
      const start = performance.now();
      const tick = now => {
        const t = Math.max(0, now - start); // the first frame can carry a timestamp from before start
        let i = stops.findIndex(s => s[0] > t);
        if (i < 0) { render(.54); input.value = '0.54'; stopAuto(); return; }
        const [t0, a] = stops[i - 1], [t1, b] = stops[i];
        const p = a + (b - a) * smooth(clamp((t - t0) / (t1 - t0)));
        render(p);
        input.value = p.toFixed(2);
        auto = requestAnimationFrame(tick);
      };
      auto = requestAnimationFrame(tick);
    };
    setTimeout(play, 3400); // after the figure has arrived
  }

  /* ── Top bar: state, progress, current section ── */
  const bar = $('#bar');
  const navLinks = $$('.bar-nav a');
  const sections = navLinks.map(a => $(a.hash)).filter(Boolean);
  let queued = false;
  const onScroll = () => {
    queued = false;
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.classList.toggle('is-scrolled', y > 16);
    bar.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);
    let current = null;
    for (const s of sections) if (s.getBoundingClientRect().top <= innerHeight * .34) current = s.id;
    if (max > 0 && y >= max - 40) current = 'contact';
    navLinks.forEach(a => {
      const on = a.hash === '#' + current;
      if (on === a.hasAttribute('aria-current')) return;
      if (on) {
        a.setAttribute('aria-current', 'location');
        const nav = a.parentElement;
        if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - nav.offsetLeft - 20, behavior: reduce.matches ? 'auto' : 'smooth' });
      } else a.removeAttribute('aria-current');
    });
    scrub();
    if (net) {
      // Starts a little lower than the current site's framing, then flattens and fades out with the first screen.
      const t = smooth(clamp(y / (innerHeight * .8)));
      const s0 = 1 + (1 / netK - 1) * .28;
      net.style.setProperty('--net-s', (s0 + (1 / netK - s0) * t).toFixed(4));
      net.style.setProperty('--net-o', (.8 * (1 - t)).toFixed(3));
      net.classList.toggle('is-gone', t >= 1);
    }
  };
  // The network canvas is rendered wider than the screen so that scaling it down toward the
  // lower, flatter framing still covers the full width. Uniform scaling is exact here: the
  // camera's vertical field of view is fixed, so a shorter canvas is the same picture, smaller.
  const net = $('.landing-network');
  let netK = 1;
  const fitNet = () => {
    if (!net) return;
    const settled = innerWidth <= 760 ? clamp(innerHeight * .48, 300, 460) : clamp(innerHeight * .5, 340, 640);
    netK = Math.max(1, net.offsetHeight / settled);
    net.style.width = Math.ceil(innerWidth * netK) + 'px';
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', () => { fitNet(); onScroll(); }, { passive: true });

  /* ── The research question lights up word by word as it crosses the screen ── */
  const question = $('[data-scrub]');
  let words = [];
  if (question && !reduce.matches) {
    const wrap = node => {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(part => {
            if (!part.trim()) { frag.append(part); return; }
            const span = document.createElement('span');
            span.className = 'w';
            span.textContent = part;
            frag.append(span);
            words.push(span);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) wrap(child);
      });
    };
    wrap(question);
  }
  function scrub() {
    if (!words.length) return;
    const rect = question.getBoundingClientRect();
    const progress = clamp((innerHeight * .92 - rect.top) / (innerHeight * .5 + rect.height * .5));
    const lit = progress * (words.length + 1.5);
    words.forEach((w, i) => { w.style.opacity = String(.14 + .86 * clamp(lit - i)); });
  }

  /* ── Reveal on entry ──
        Single elements carry data-reveal. A data-reveal-group reveals its .rv-item children
        one after another, which is how the publication, background and patent entries arrive. ── */
  const revealer = new IntersectionObserver(entries => entries.forEach(e => {
    // Anything already above the screen (after a jump from the menu) is shown without ceremony.
    if (!e.isIntersecting && !(e.boundingClientRect.height && e.boundingClientRect.bottom < 0)) return;
    e.target.classList.add('is-in');
    revealer.unobserve(e.target);
  }), { rootMargin: '0px 0px -7% 0px', threshold: 0 });
  const group = (container, items) => {
    container.setAttribute('data-reveal-group', '');
    items.filter(Boolean).forEach((item, i) => {
      item.classList.add('rv-item');
      item.style.setProperty('--i', Math.min(i, 7));
    });
  };
  $$('.publication').forEach(p => group(p, [$('.pub-year', p), ...$('.pub-body', p).children]));
  $$('.institution-entry').forEach(e => group(e, [$('.institution-mark', e), ...$('.institution-body', e).children]));
  $$('.service-entry').forEach(e => group(e, [...e.children]));
  $$('.patent-entry').forEach(e => group(e, [...e.children]));
  $$('.publications-section, .background-section, .service-section, .patents-section, .contact').forEach(s => s.setAttribute('data-rule', ''));
  $$('.section-heading, .publication-controls, .filter-row, .publication-footer, .background-group > h3, .service-group > h3, .subsection-heading, .section-description, .patent-jumps, .reviewer-list, .patent-archive, .foot')
    .forEach(el => el.setAttribute('data-reveal', ''));
  $$('[data-reveal], [data-reveal-group], [data-rule]').forEach(el => revealer.observe(el));

  /* ── Research figures ──
        Each figure keeps the data-* timeline of the click-through story (research-motion.js).
        Here it is extended per scene: supporting marks build first, the argument draws on top,
        and one quiet pulse stays on the point the figure is about. ── */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const mark = (nodes, kind, from, to, step = 0) => nodes.filter(Boolean).forEach((n, i) => {
    if (kind === 'draw') { n.setAttribute('data-draw', ''); n.setAttribute('pathLength', '1'); }
    else n.setAttribute('data-appear', '');
    if (kind === 'pop') { n.setAttribute('data-pop', ''); n.classList.add('fx-pop'); }
    n.dataset.from = (from + i * step).toFixed(3);
    n.dataset.to = (to + i * step).toFixed(3);
  });
  const remap = (svg, offset, k) => $$('[data-from][data-to]', svg).forEach(n => {
    n.dataset.from = (offset + Number(n.dataset.from) * k).toFixed(3);
    n.dataset.to = (offset + Number(n.dataset.to) * k).toFixed(3);
  });
  const pulse = (svg, x, y, r, color, delay = 0) => {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('class', 'fx-pulse');
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', r);
    c.setAttribute('fill', 'none'); c.setAttribute('stroke', color); c.setAttribute('stroke-width', '1.1');
    c.setAttribute('aria-hidden', 'true');
    c.style.animationDelay = delay + 's';
    svg.append(c);
  };
  const byX = (a, b) => Number(a.getAttribute('cx') ?? a.getAttribute('x')) - Number(b.getAttribute('cx') ?? b.getAttribute('x'));
  const enhance = {
    judgment(svg) {
      mark($$('path[stroke="#dce6f1"]', svg), 'draw', 0, .2, .035);
      mark([$('path[fill="#f0f5fd"]', svg)], 'appear', .3, .72);
      mark($$('path[stroke="#e1eafb"]', svg), 'appear', .36, .5, .05);
      pulse(svg, 179, 151, 5.5, '#152f50');
    },
    reliability(svg) {
      mark([$('path[fill="#e4eeff"]', svg)], 'appear', .28, .6);
      pulse(svg, 268, 151, 7, '#175aca');
    },
    llm(svg) {
      pulse(svg, 17, 35, 7, '#175aca');
    },
    tta(svg) {
      pulse(svg, 137.5, 244, 5, '#152f50');
      return 4800;
    },
    spectrum(svg) {
      mark($$('circle[fill="#316aa4"]', svg), 'pop', 0, .12, .014);
      mark($$('circle[fill="#b8d9ee"]', svg), 'appear', .04, .16, .014);
      mark([$('rect[fill="#183755"]', svg)], 'appear', .26, .42);
      mark($$('rect[fill="#90b0c9"]', svg).sort(byX), 'appear', .36, .46, .012);
      mark($$('path[stroke-dasharray="3 4"]', svg), 'appear', .42, .6, .07);
      [[240, 108], [329, 90], [411, 77]].forEach(([x, y], i) => pulse(svg, x, y, 4.7, '#175aca', i * .5));
      return 3800;
    },
    experiment(svg) {
      mark($$('path[stroke="#536b80"]', svg), 'draw', 0, .32, .04);
    },
    sources(svg) {
      remap(svg, .3, .7);
      mark($$('path[stroke="#a9bdd1"]', svg), 'draw', 0, .11, .006);
      mark($$('circle[fill="#6989ac"], circle[fill="#9eb6ce"]', svg).sort(byX), 'pop', .03, .12, .011);
      mark($$('path[stroke="#b5c8dd"]', svg), 'draw', .08, .22, .014);
      // Draw the excerpt on the same two beats as the body rows immediately above and below it.
      mark($$('#plate-sources-passage-lines path', svg), 'draw', .15, .29, .014);
      pulse(svg, 185, 181, 9, '#175aca');
      return 4400;
    },
    patient(svg) {
      pulse(svg, 39, 235, 27, '#89632d');
    }
  };
  const backOut = t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
  function preparePerturbations(svg) {
    const dots = $$('[data-tta-scores] circle', svg);
    const start = Math.min(...dots.map(dot => Number(dot.dataset.from)));
    const end = Math.max(...dots.map(dot => Number(dot.dataset.to)));
    const rotate = $('[data-perturb="rotate"]', svg);
    const zoom = $('[data-perturb="zoom"]', svg);
    const contrast = $('[data-perturb="contrast"]', svg);
    let previous;
    return progress => {
      const t = clamp((progress - start) / (end - start));
      if (t === previous) return;
      previous = t;
      // Keep the original card images during the fan-out and after the last dot.
      if (t === 0 || t === 1) {
        rotate.removeAttribute('transform');
        zoom.removeAttribute('transform');
        contrast.style.removeProperty('filter');
        return;
      }
      const phase = Math.PI * t;
      const envelope = Math.sin(phase);
      const angle = 9 * envelope * Math.sin(2 * phase);
      const scale = 1 + .24 * envelope ** 2;
      const gain = 1 + .46 * envelope * Math.sin(3 * phase);
      rotate.setAttribute('transform', `rotate(${angle.toFixed(3)} 48 62)`);
      zoom.setAttribute('transform', `translate(68 62) scale(${scale.toFixed(4)}) translate(-68 -62)`);
      contrast.style.filter = `contrast(${gain.toFixed(4)})`;
    };
  }
  const scenes = $$('svg.story-scene').map(svg => {
    const duration = (!reduce.matches && enhance[svg.dataset.scene]?.(svg)) || 3200;
    const parts = $$('[data-from][data-to]', svg).map(node => {
      const d = node.dataset;
      if (node.hasAttribute('data-draw')) node.style.strokeDasharray = '1';
      return {
        node, from: Number(d.from), to: Number(d.to),
        draw: node.hasAttribute('data-draw'), appear: node.hasAttribute('data-appear'), pop: node.hasAttribute('data-pop'),
        shiftX: Number(d.shiftX || 0), shiftY: Number(d.shiftY || 0), scaleFrom: Number(d.scaleFrom ?? 1),
        path: d.follow ? document.getElementById(d.follow) : null
      };
    });
    const updateImages = svg.dataset.scene === 'tta' ? preparePerturbations(svg) : null;
    return { svg, parts, duration, updateImages, played: false, frame: 0 };
  });
  function drawScene(scene, progress) {
    scene.updateImages?.(progress);
    for (const part of scene.parts) {
      const t = clamp((progress - part.from) / (part.to - part.from));
      const e = smooth(t);
      if (part.draw) {
        part.node.style.strokeDashoffset = String(1 - e);
        part.node.style.visibility = e <= 0 ? 'hidden' : '';
      }
      if (part.appear) part.node.style.opacity = String(e);
      if (part.pop) part.node.style.transform = `scale(${t <= 0 ? 0 : backOut(t)})`;
      if (part.path) {
        part.length ??= part.path.getTotalLength();
        const pt = part.path.getPointAtLength(e * part.length);
        part.node.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
      } else if (part.shiftX || part.shiftY || part.scaleFrom !== 1) {
        const r = 1 - e;
        let tf = `translate(${part.shiftX * r} ${part.shiftY * r})`;
        if (part.scaleFrom !== 1) tf += ` scale(${1 + (part.scaleFrom - 1) * r})`;
        part.node.setAttribute('transform', tf);
      }
    }
  }
  function playScene(scene) {
    if (reduce.matches) return settle(scene);
    cancelAnimationFrame(scene.frame);
    scene.played = true;
    scene.svg.classList.remove('is-done');
    drawScene(scene, 0);
    const start = performance.now() + 200;
    const tick = now => {
      const p = clamp((now - start) / scene.duration);
      drawScene(scene, p);
      if (p < 1) scene.frame = requestAnimationFrame(tick);
      else scene.svg.classList.add('is-done');
    };
    scene.frame = requestAnimationFrame(tick);
  }
  const settle = scene => { cancelAnimationFrame(scene.frame); scene.played = true; drawScene(scene, 1); };

  // A journal-style plate above each figure: number, title, and a replay control.
  scenes.forEach((scene, i) => {
    const head = document.createElement('div');
    head.className = 'fig-head';
    const no = document.createElement('span');
    no.className = 'fig-no';
    no.textContent = 'Fig. ' + (i + 1);
    const title = document.createElement('span');
    title.className = 'fig-title';
    title.textContent = $('title', scene.svg)?.textContent || '';
    head.append(no, title);
    if (!reduce.matches) {
      const replay = document.createElement('button');
      replay.type = 'button';
      replay.className = 'fig-replay';
      replay.innerHTML = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg><span>Replay</span>';
      replay.setAttribute('aria-label', 'Replay the animation of figure ' + (i + 1));
      replay.addEventListener('click', () => playScene(scene));
      head.append(replay);
    }
    scene.svg.before(head);
  });

  if (reduce.matches) scenes.forEach(settle);
  else {
    scenes.forEach(s => drawScene(s, 0));
    const stage = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      const scene = scenes.find(s => s.svg === e.target);
      if (!scene.played) playScene(scene);
      stage.unobserve(e.target);
    }), { threshold: .45 });
    const live = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle('is-live', e.isIntersecting)));
    scenes.forEach(s => { stage.observe(s.svg); live.observe(s.svg); });
  }
  reduce.addEventListener('change', () => { if (reduce.matches) scenes.forEach(settle); });
  addEventListener('beforeprint', () => scenes.forEach(settle));

  /* ── Publications: Selected shows covers, summaries and films; All work is bibliography only ── */
  const list = $('.publication-list');
  if (list) {
    const papers = $$('.publication', list);
    const order = p => Number(p.dataset.allOrder ?? p.id.slice(4));
    const allPapers = [...papers].sort((a, b) => Number(b.dataset.year) - Number(a.dataset.year) || order(a) - order(b));
    const search = $('#pub-search');
    const topic = $('#topic-filter');
    const tabs = $$('[data-collection]');
    let collection = 'selected';
    const filter = () => {
      const query = search.value.trim().toLocaleLowerCase();
      let count = 0;
      (collection === 'selected' ? papers : allPapers).forEach(p => list.append(p));
      list.dataset.collection = collection;
      papers.forEach(p => {
        const visible = (collection === 'all' || p.dataset.featured === 'true') &&
          (topic.value === 'all' || p.dataset.topic === topic.value) &&
          (!query || p.textContent.toLocaleLowerCase().includes(query));
        p.hidden = !visible;
        const rich = visible && collection === 'selected';
        $$('.paper-media, .cover-feature, .pub-metrics, .paper-contribution', p).forEach(el => { el.hidden = !rich; });
        if (!rich) {
          $$('video', p).forEach(v => v.pause());
          $$('details.paper-media', p).forEach(d => { d.open = false; });
        }
        if (visible) count++;
      });
      tabs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.collection === collection)));
      $('#result-count').textContent = `${count} ${collection === 'selected' ? 'selected ' : ''}${count === 1 ? 'work' : 'works'}`;
      $('#no-results').hidden = count !== 0;
      $('#show-all').hidden = collection === 'all';
    };
    const reset = () => { collection = 'all'; topic.value = 'all'; search.value = ''; filter(); };
    tabs.forEach(b => b.addEventListener('click', () => { collection = b.dataset.collection; filter(); }));
    topic.addEventListener('change', () => { collection = 'all'; filter(); });
    search.addEventListener('input', () => { collection = 'all'; filter(); });
    $('#show-all').addEventListener('click', () => {
      reset();
      $('[data-collection="all"]').focus({ preventScroll: true });
      $('.publication-controls').scrollIntoView({ block: 'start' });
    });
    $('#reset-search').addEventListener('click', () => { reset(); search.focus(); });
    $$('[data-topic-link]').forEach(a => a.addEventListener('click', () => {
      collection = 'all'; topic.value = a.dataset.topicLink; search.value = ''; filter();
    }));
    $$('a[href^="#pub-"]').forEach(a => a.addEventListener('click', () => {
      if ($(a.getAttribute('href'))?.hidden) reset();
    }));
    filter();

    // "Research film" links in the research section open the film under its paper.
    $$('a[data-film]').forEach(a => a.addEventListener('click', () => {
      collection = 'selected'; topic.value = 'all'; search.value = ''; filter();
      const media = $(a.getAttribute('href') + ' details.paper-media');
      if (media) media.open = true;
    }));

    const films = $$('.paper-media video');
    $$('details.paper-media').forEach(d => d.addEventListener('toggle', () => { if (!d.open) $('video', d)?.pause(); }));
    films.forEach(f => f.addEventListener('play', () => films.forEach(o => { if (o !== f) o.pause(); })));
  }

  /* ── Copy email ── */
  $('#copy-email')?.addEventListener('click', async () => {
    const status = $('#copy-status');
    try {
      if (!navigator.clipboard) throw new Error('Clipboard is unavailable');
      await navigator.clipboard.writeText('ytkim@mgh.harvard.edu');
      status.textContent = 'Email address copied.';
    } catch (_) { status.textContent = 'Select and copy: ytkim@mgh.harvard.edu'; }
  });

  fitNet();
  onScroll();
})();
