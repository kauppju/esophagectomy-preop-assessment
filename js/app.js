import { createAssessment, evidenceForRow, states } from './assessment.js';

const byId = (id) => document.getElementById(id);
const stateById = new Map(states.map((state) => [state.id, state]));
const views = ['assessment', 'evidence', 'about'];
const navLinks = [...document.querySelectorAll('nav a')];
const loadStatus = byId('load-status');

async function loadJSON(name) {
  const response = await fetch(new URL(`../data/${name}.json`, import.meta.url), {
    credentials: 'omit',
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`Could not load ${name}.`);
  return response.json();
}

function element(tag, value = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = value;
  node.className = className;
  return node;
}

function sourceLink(reference, displayTitle = reference.title) {
  const link = element('a', displayTitle);
  const url = new URL(reference.url);
  if (url.protocol === 'https:') {
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}

function showView(id, focusHeading = false) {
  for (const view of views) byId(view).hidden = view !== id;
  for (const link of navLinks) {
    if (link.hash === `#${id}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focusHeading) {
    const heading = byId(`${id}-title`);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function renderCriterion(criterion, statusDefinitions) {
  const item = element('li');
  item.append(element('strong', criterion.originalDescription));
  const evidenceLabel = statusDefinitions[criterion.evidenceStatus]?.label ?? 'Evidence status missing';
  const review = criterion.clinicalReviewStatus === 'pending-human-review'
    ? 'Clinical review pending' : criterion.clinicalReviewStatus;
  item.append(
    element('p', `${evidenceLabel} · ${review} · Draft category unvalidated`, 'meta'),
    element('p', criterion.applicabilityToEsophagectomy),
    element('p', criterion.limitations),
    element('p', `${criterion.id} · Evidence checked ${criterion.lastReviewedDate}`, 'meta'),
  );

  if (!criterion.sources.length) {
    item.append(element('p', 'No supporting reference linked.', 'meta'));
    return item;
  }

  const links = element('ul', '', 'criterion-list');
  for (const { id, reference } of criterion.sources) {
    const source = element('li');
    if (reference) {
      source.append(sourceLink(reference));
      source.append(element('p', reference.supportedClaim, 'meta'));
    } else {
      source.textContent = `Reference unavailable (${id}).`;
    }
    links.append(source);
  }
  item.append(links);
  return item;
}

function renderDomainEvidence(domain, evidence, referenceById) {
  const container = element('div');
  container.append(element('p', domain.notes, 'domain-notes'));
  for (const row of domain.rows) {
    const section = element('div', '', 'criterion-row');
    section.append(
      element('h3', stateById.get(row.category).label, `row-category state-${row.category}`),
      element('p', row.originalDescription, 'original'),
    );
    const criteria = evidenceForRow(row.id, evidence.criteria, referenceById);
    if (criteria.length) {
      const list = element('ul', '', 'criterion-list');
      list.append(...criteria.map((criterion) => renderCriterion(criterion, evidence.statuses)));
      section.append(list);
    } else {
      section.append(element('p', 'Evidence mapping missing. Clinical review pending.', 'meta'));
    }
    container.append(section);
  }
  return container;
}

function renderDomain(domain, evidence, referenceById) {
  const article = element('article', '', 'domain state-unknown');
  article.dataset.domain = domain.id;
  const fieldset = element('fieldset');
  fieldset.append(element('legend', domain.name), element('p', domain.subtitle, 'domain-subtitle'));
  const options = element('div', '', 'options');
  for (const state of states) {
    const label = element('label', '', `option state-${state.id}`);
    const radio = element('input', '', 'sr-only');
    radio.type = 'radio';
    radio.name = domain.id;
    radio.value = state.id;
    radio.checked = state.id === 'unknown';
    label.append(radio, element('span', state.optionLabel ?? state.label));
    options.append(label);
  }
  fieldset.append(options);
  const details = element('details');
  const disclosure = element('summary', 'Draft criteria & evidence');
  disclosure.setAttribute('aria-label', `${domain.name} draft criteria and evidence`);
  details.append(disclosure, renderDomainEvidence(domain, evidence, referenceById));
  article.append(fieldset, details);
  return article;
}

function initializeAssessment(domains, evidence, referenceById) {
  const assessment = createAssessment(domains);
  const cards = new Map(domains.map((domain) => [
    domain.id, renderDomain(domain, evidence, referenceById),
  ]));
  const cardsContainer = byId('domains');
  cardsContainer.append(...cards.values());
  const counts = byId('counts');
  const countNodes = new Map(states.map(({ id, label }) => {
    const group = element('div', '', `count state-${id}`);
    const value = element('dd');
    value.dataset.count = id;
    group.append(element('dt', label), value);
    counts.append(group);
    return [id, value];
  }));
  const selectionNodes = new Map(domains.map(({ id, name }) => {
    const item = element('li');
    const value = element('span');
    item.append(element('span', name), value);
    byId('selections').append(item);
    return [id, value];
  }));

  function updateSummary() {
    const { counts: values, selections, unresolved } = assessment.getSummary();
    for (const { id } of states) countNodes.get(id).textContent = values[id];
    for (const { id, state } of selections) {
      const card = cards.get(id);
      card.className = `domain state-${state}`;
      card.querySelector(`input[value="${state}"]`).checked = true;
      const selection = selectionNodes.get(id);
      selection.className = `selection-state state-${state}`;
      selection.textContent = stateById.get(state).label;
    }
    byId('distribution').replaceChildren(...states.flatMap(({ id }) =>
      Array.from({ length: values[id] }, () => element('span', '', `state-${id}`)),
    ));
    byId('summary-announcement').textContent = states.map(({ id, label }) => `${label} ${values[id]}`).join(', ');
    byId('unresolved').textContent = unresolved.length
      ? `${unresolved.length} unresolved · ${unresolved.map(({ name }) => name).join(', ')}`
      : 'All domains have a selection.';
  }

  cardsContainer.addEventListener('change', ({ target }) => {
    if (target.matches('input[type="radio"]')) {
      assessment.select(target.name, target.value);
      updateSummary();
    }
  });
  byId('summary-jump').addEventListener('click', () => {
    const summary = byId('assessment-summary');
    summary.focus({ preventScroll: true });
    summary.scrollIntoView({ block: 'start' });
  });
  byId('reset').addEventListener('click', () => {
    assessment.reset();
    updateSummary();
  });
  updateSummary();
}

function initializeEvidence(domains, evidence, references, referenceById) {
  byId('audit-status').textContent = `${evidence.criteria.length} criteria mapped · Reviewed ${evidence.reviewDate} · Clinical review pending`;
  const filter = byId('evidence-domain');
  const results = byId('audit-results');
  const audits = domains.map((domain) => {
    const option = element('option', domain.name);
    option.value = domain.id;
    filter.append(option);
    const audit = element('details');
    audit.append(element('summary', domain.name), renderDomainEvidence(domain, evidence, referenceById));
    return { id: domain.id, audit };
  });

  function applyFilter() {
    for (const { id, audit } of audits) {
      audit.hidden = Boolean(filter.value && filter.value !== id);
      audit.open = filter.value === id;
    }
  }

  results.append(...audits.map(({ audit }) => audit));
  filter.addEventListener('change', applyFilter);
  for (const { label, description } of Object.values(evidence.statuses)) {
    byId('evidence-legend').append(element('dt', label), element('dd', description));
  }
  for (const reference of references) {
    const item = element('li');
    const title = reference.year ? `${reference.title} (${reference.year})` : reference.title;
    item.append(sourceLink(reference, title), element('p', reference.supportedClaim));
    byId('references').append(item);
  }
}

async function start() {
  const [{ domains }, { references }, evidence] = await Promise.all([
    loadJSON('domains'), loadJSON('references'), loadJSON('evidence-map'),
  ]);
  const referenceById = new Map(references.map((reference) => [reference.id, reference]));
  initializeAssessment(domains, evidence, referenceById);
  initializeEvidence(domains, evidence, references, referenceById);
  loadStatus.hidden = true;

  let currentView;
  function route(focusHeading = false) {
    const id = location.hash.slice(1);
    if (views.includes(id)) currentView = id;
    else if (id !== 'main' || !currentView) currentView = 'assessment';
    showView(currentView, focusHeading && views.includes(id));
  }

  window.addEventListener('hashchange', () => route(true));
  route();
}

start().catch((error) => {
  loadStatus.textContent = 'The prototype could not load its content. Reload from the local server or GitHub Pages.';
  loadStatus.classList.add('notice');
  console.error(error);
});
