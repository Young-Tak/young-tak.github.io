(() => {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const number = new Intl.NumberFormat('ko-KR');
  const percent = new Intl.NumberFormat('ko-KR', {style: 'percent', maximumFractionDigits: 1});
  const names = typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames('ko', {type: 'region', fallback: 'code'}) : null;
  const byName = new Intl.Collator('ko');
  let mapTemplate = null;
  let currentRequest = null;

  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function svgElement(tag, attributes = {}) {
    const node = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function groupRows(rows, total) {
    const grouped = new Map();
    for (const row of Array.isArray(rows) ? rows : []) {
      if (!Number.isSafeInteger(row?.count) || row.count < 0) continue;
      const raw = String(row.name ?? '').trim().toUpperCase();
      const code = /^[A-Z]{2}$/.test(raw) && raw !== 'XX' && raw !== 'ZZ' ? raw : 'unknown';
      grouped.set(code, (grouped.get(code) || 0) + row.count);
    }
    const countries = [];
    const other = [];
    let reported = 0;
    for (const [code, count] of grouped) {
      reported += count;
      if (code === 'unknown') {
        other.push({code, count, label: '국가 정보 없음'});
      } else {
        countries.push({code, count, label: names?.of(code) || code});
      }
    }
    const remainder = total === null ? 0 : Math.max(0, total - reported);
    if (remainder > 0) {
      other.push({code: 'remainder', count: remainder, label: grouped.size ? '목록 외 합계' : '국가별 집계 미제공'});
    }
    return {countries, other, reported, remainder};
  }

  // Upper bounds on a logarithmic scale keep lower-traffic countries distinguishable.
  function colorScale(rows) {
    const max = rows.reduce((value, row) => Math.max(value, row.count), 0);
    if (!max) return [];
    const bounds = [...new Set([1, Math.ceil(max ** (1 / 3)), Math.ceil(max ** (2 / 3)), max])];
    return bounds.map((end, i) => ({
      start: i === 0 ? 1 : bounds[i - 1] + 1,
      end,
      level: bounds.length === 1 ? 4 : 1 + Math.round(3 * i / (bounds.length - 1))
    }));
  }

  async function getMap(signal) {
    if (mapTemplate) return mapTemplate.cloneNode(true);
    const response = await fetch('./world-map.svg', {signal, mode: 'same-origin', credentials: 'omit'});
    if (!response.ok) throw new Error('Map unavailable');
    const source = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
    if (!source.querySelector('path[data-country="KR"]')) throw new Error('Invalid map');
    const map = svgElement('svg', {viewBox: '0 0 960 463', class: 'geo-world', role: 'group', 'aria-label': '국가별 페이지 조회 세계 지도'});
    const grid = source.querySelector('[data-graticule]');
    if (grid) map.append(svgElement('path', {d: grid.getAttribute('d'), class: 'geo-grid', 'aria-hidden': 'true'}));
    for (const shape of source.querySelectorAll('g > path')) {
      const path = svgElement('path', {d: shape.getAttribute('d'), class: 'geo-country', 'aria-hidden': 'true'});
      if (shape.hasAttribute('data-country')) {
        for (const key of ['country', 'x', 'y']) path.dataset[key] = shape.dataset[key];
      }
      map.append(path);
    }
    if (!signal.aborted) mapTemplate = map;
    return map.cloneNode(true);
  }

  function clear() {
    currentRequest?.abort();
    currentRequest = null;
    document.getElementById('geography-content')?.replaceChildren();
  }

  async function render(rows, {totalRecords} = {}) {
    clear();
    const root = document.getElementById('geography-content');
    if (!root) return;
    const request = new AbortController();
    currentRequest = request;
    const total = Number.isSafeInteger(totalRecords) && totalRecords >= 0 ? totalRecords : null;
    const {countries, other, reported, remainder} = groupRows(rows, total);
    const entries = new Map([...countries, ...other].map(row => [row.code, row]));
    const positive = countries.filter(row => row.count > 0);
    const scale = colorScale(positive);
    const ratio = n => {
      if (total === null || reported > total || !total) return '—';
      return n > 0 && n / total < 0.001 ? '0.1% 미만' : percent.format(n / total);
    };
    const rankByCount = (a, b) => b.count - a.count || byName.compare(a.label, b.label);
    const ranked = [...countries].sort(rankByCount);
    const ranks = new Map(ranked.map((row, i) => [row.code, i + 1]));
    const buttons = new Map();
    const paths = new Map();
    let selected = null;
    let pin = null;
    let mapLoaded = false;

    const layout = element('div', 'geo-layout');
    const figure = element('div', 'geo-figure');
    const header = element('div', 'geo-readout');
    const detail = element('div', 'geo-detail');
    detail.setAttribute('aria-live', 'polite');
    detail.setAttribute('aria-atomic', 'true');
    const title = element('p', 'geo-detail-title');
    const value = element('p', 'geo-detail-value');
    detail.append(title, value);
    const reset = element('button', 'geo-reset', '선택 해제');
    reset.type = 'button';
    reset.hidden = true;
    header.append(detail, reset);
    const canvas = element('div', 'geo-canvas');
    canvas.append(element('p', 'geo-map-message', '지도를 불러오는 중입니다.'));
    const legend = element('div', 'geo-legend');
    legend.setAttribute('aria-label', '지도 색상 범례');
    const neutralLabel = remainder || total === null || reported > total ? '집계 미표시' : '조회 없음';
    const swatches = [{level: 0, label: neutralLabel}, ...scale.map(({start, end, level}) => ({
      level, label: (start === end ? number.format(end) : number.format(start) + '–' + number.format(end)) + '건'
    }))];
    for (const {level, label} of swatches) {
      const item = element('span', 'geo-legend-item');
      item.append(element('i', 'geo-swatch geo-level-' + level), document.createTextNode(label));
      legend.append(item);
    }
    figure.append(header, canvas, legend);

    const listPanel = element('div', 'geo-list-panel');
    const listHead = element('div', 'geo-list-head');
    const listTitle = element('h3', '', '국가·지역 순위');
    const sort = element('select', 'geo-sort');
    sort.setAttribute('aria-label', '국가·지역 목록 정렬');
    for (const [key, label] of [['count', '조회 많은 순'], ['name', '이름순']]) {
      const option = element('option', '', label);
      option.value = key;
      sort.append(option);
    }
    sort.disabled = countries.length < 2;
    listHead.append(listTitle, sort);
    const columns = element('div', 'geo-columns');
    columns.setAttribute('aria-hidden', 'true');
    columns.append(element('span', '', '국가·지역'), element('span', '', '조회'), element('span', '', '전체 대비'));
    const list = element('ul', 'geo-list');
    list.setAttribute('aria-label', '국가·지역별 페이지 조회 수와 기간 전체 대비 비율');

    function updateSelection(code) {
      paths.get(selected)?.classList.remove('geo-selected');
      paths.get(selected)?.setAttribute('aria-pressed', 'false');
      buttons.get(selected)?.setAttribute('aria-pressed', 'false');
      selected = code;
      const row = entries.get(code);
      const shape = paths.get(code);
      if (shape) {
        shape.classList.add('geo-selected');
        shape.setAttribute('aria-pressed', 'true');
      }
      if (pin) {
        pin.setAttribute('visibility', shape ? 'visible' : 'hidden');
        if (shape) pin.setAttribute('transform', 'translate(' + shape.dataset.x + ' ' + shape.dataset.y + ')');
      }
      reset.hidden = !row;
      if (row) {
        buttons.get(code)?.setAttribute('aria-pressed', 'true');
        title.textContent = row.label;
        const share = ratio(row.count);
        value.textContent = number.format(row.count) + '건' + (share === '—' ? '' : ' · 전체의 ' + share);
        if (ranks.has(code) && mapLoaded && !shape) value.textContent += ' · 지도 경계 없음';
      } else {
        title.textContent = '전체 국가·지역';
        value.textContent = (total === null ? '전체 조회 미제공' : '조회 ' + number.format(total) + '건')
          + ' · 국가·지역 ' + number.format(positive.length) + '곳' + (remainder ? ' 확인' : '');
      }
    }

    function clearSelection() {
      const focusTarget = document.activeElement === reset ? buttons.get(selected) : null;
      updateSelection(null);
      focusTarget?.focus({preventScroll: true});
    }
    function toggle(code) {
      updateSelection(code === selected ? null : code);
    }
    function populateList() {
      const sorted = sort.value === 'name' ? [...countries].sort((a, b) => byName.compare(a.label, b.label)) : ranked;
      list.replaceChildren();
      buttons.clear();
      for (const row of [...sorted, ...other]) {
        const item = element('li', 'geo-list-item');
        const button = element('button', 'geo-row');
        button.type = 'button';
        button.setAttribute('aria-pressed', String(selected === row.code));
        button.setAttribute('aria-label', row.label + ', 조회 ' + number.format(row.count) + '건, 전체 대비 ' + ratio(row.count));
        const country = element('span', 'geo-country-name');
        const rank = ranks.get(row.code);
        if (rank) {
          country.append(element('span', 'geo-rank', String(rank).padStart(2, '0')));
        } else {
          item.classList.add('geo-unlocated');
        }
        country.append(element('span', '', row.label));
        button.append(country, element('span', 'geo-count', number.format(row.count)), element('span', 'geo-share', ratio(row.count)));
        button.addEventListener('click', () => toggle(row.code));
        buttons.set(row.code, button);
        item.append(button);
        list.append(item);
      }
    }
    sort.addEventListener('change', populateList);
    reset.addEventListener('click', clearSelection);
    layout.addEventListener('keydown', event => {
      if (event.key === 'Escape' && selected) {
        event.preventDefault();
        clearSelection();
      }
    });
    populateList();
    listPanel.append(listHead);
    if (entries.size) {
      listPanel.append(columns, list);
      if (entries.size > 8) {
        listPanel.append(element('p', 'geo-list-note', `목록 ${number.format(entries.size)}개 항목 · 스크롤하여 더 보기`));
      }
    } else {
      listPanel.append(element('p', 'geo-list-note', total === 0 ? '선택한 기간에 페이지 조회가 없습니다.' : '국가별 집계를 확인할 수 없습니다.'));
    }
    if (remainder && reported) {
      listPanel.append(element('p', 'geo-list-note', '목록 외 합계는 국가별 목록에 포함되지 않은 조회입니다.'));
    } else if (total !== null && reported > total) {
      listPanel.append(element('p', 'geo-list-note', '전체 조회와 국가별 집계가 일치하지 않아 비율을 표시할 수 없습니다.'));
    }
    layout.append(figure, listPanel);
    root.append(layout);
    updateSelection(null);

    try {
      const map = await getMap(request.signal);
      if (request.signal.aborted) return;
      mapLoaded = true;
      for (const path of map.querySelectorAll('[data-country]')) {
        const code = path.dataset.country;
        const row = entries.get(code);
        if (!row) continue;
        const level = scale.find(bucket => row.count <= bucket.end)?.level;
        if (row.count && level) path.classList.add('geo-level-' + level);
        paths.set(code, path);
        path.removeAttribute('aria-hidden');
        path.setAttribute('role', 'button');
        path.setAttribute('tabindex', '0');
        path.setAttribute('aria-pressed', 'false');
        const name = row.label + ' · 조회 ' + number.format(row.count) + '건';
        path.setAttribute('aria-label', name);
        const tooltip = svgElement('title');
        tooltip.textContent = name;
        path.append(tooltip);
        path.addEventListener('click', () => toggle(code));
        path.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            toggle(code);
          }
        });
      }
      pin = svgElement('g', {class: 'geo-pin', visibility: 'hidden', 'aria-hidden': 'true'});
      pin.append(svgElement('circle', {r: 7.5}), svgElement('circle', {r: 3.5}));
      map.append(pin);
      canvas.replaceChildren(map);
      updateSelection(selected);
    } catch {
      if (request.signal.aborted) return;
      canvas.replaceChildren(element('p', 'geo-map-message', '지도를 불러오지 못했습니다. 국가별 조회는 목록에서 확인할 수 있습니다.'));
      legend.hidden = true;
    }
  }

  window.AdminGeography = Object.freeze({render, clear});
})();
