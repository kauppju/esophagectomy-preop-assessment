import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createAssessment, evidenceForRow, states } from '../js/assessment.js';

const read = async (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const { domains } = JSON.parse(await read('data/domains.json'));
const { references } = JSON.parse(await read('data/references.json'));
const { criteria, statuses } = JSON.parse(await read('data/evidence-map.json'));
const refs = new Map(references.map((reference) => [reference.id, reference]));

test('all nine domains have four states, default to unknown and appear unresolved', () => {
  assert.deepEqual(domains.map(({ id }) => id), [
    'cardiac', 'pulmonary', 'functional', 'nutrition', 'liver', 'renal', 'cognition',
    'systemic', 'vascular',
  ]);
  assert.deepEqual(states.map(({ id }) => id), ['green', 'amber', 'red', 'unknown']);
  const summary = createAssessment(domains).getSummary();
  assert.deepEqual(summary.counts, { green: 0, amber: 0, red: 0, unknown: 9 });
  assert.deepEqual(summary.unresolved, summary.selections);
});

test('each domain can change and return to unknown, with deterministic counts', () => {
  const assessment = createAssessment(domains);
  for (const { id } of domains) {
    for (const { id: state } of states) {
      assessment.select(id, state);
      const { counts, selections } = assessment.getSummary();
      assert.equal(counts[state], state === 'unknown' ? 9 : 1);
      assert.equal(selections.find((selection) => selection.id === id).state, state);
      assert.equal(Object.values(counts).reduce((sum, count) => sum + count), 9);
    }
  }
  assert.throws(() => assessment.select('nonexistent', 'green'), RangeError);
  assert.throws(() => assessment.select('cardiac', 'unsafe'), RangeError);
});

test('reset clears every domain, and state is isolated per assessment', () => {
  const assessment = createAssessment(domains);
  for (const { id } of domains) assessment.select(id, 'red');
  assert.equal(assessment.getSummary().counts.red, 9);
  assert.equal(createAssessment(domains).getSummary().counts.unknown, 9);
  assessment.reset();
  assert.equal(assessment.getSummary().counts.unknown, 9);
});

test('original checklist rows and decision hypothesis are intact', async () => {
  const checklist = await read('docs/original-checklist.md');
  const categories = { '🔴': 'red', '🟡': 'amber', '🟢': 'green' };
  const expected = [...checklist.matchAll(/^- ([🔴🟡🟢]) (.+)$/gmu)]
    .map(([, symbol, originalDescription]) => ({ category: categories[symbol], originalDescription }));
  assert.equal(expected.length, 27);
  assert.deepEqual(domains.flatMap(({ rows }) => rows.map(({ category, originalDescription }) =>
    ({ category, originalDescription }))), expected);
  const hypothesis = checklist.split('**Decision Logic**\n')[1].split('\n\n')[0];
  assert.ok((await read('docs/methodology.md')).includes(hypothesis));
});

test('reference integrity, evidence coverage and clinical-review metadata', () => {
  assert.equal(refs.size, references.length);
  assert.equal(new Set(criteria.map(({ id }) => id)).size, criteria.length);
  for (const reference of references) {
    assert.equal(new URL(reference.url).protocol, 'https:');
    assert.ok(reference.title && reference.supportedClaim && reference.type);
  }
  const covered = new Set();
  for (const domain of domains) {
    for (const row of domain.rows) {
      const items = evidenceForRow(row.id, criteria, refs);
      assert.ok(items.length, row.id);
      for (const item of items) {
        covered.add(item.id);
        assert.equal(item.domainId, domain.id);
        assert.equal(item.proposedCategory, row.category);
        assert.ok(row.originalDescription.includes(item.originalDescription));
        assert.ok(statuses[item.evidenceStatus]);
        assert.ok(item.applicabilityToEsophagectomy && item.limitations);
        assert.match(item.lastReviewedDate, /^\d{4}-\d{2}-\d{2}$/);
        assert.equal(item.clinicalReviewStatus, 'pending-human-review');
        assert.equal(item.categoryValidation, 'unvalidated');
        for (const { id, reference } of item.sources) assert.ok(reference, id);
        if (!item.sources.length) assert.equal(item.evidenceStatus, 'unverified');
      }
    }
  }
  assert.equal(covered.size, criteria.length);
});

test('missing evidence records and broken reference IDs remain visible to the caller', () => {
  assert.deepEqual(evidenceForRow('missing-row', criteria, refs), []);
  const [unmapped] = evidenceForRow('test-row', [
    { rowId: 'test-row', referenceIds: ['missing-source'] },
  ], refs);
  assert.deepEqual(unmapped.sources, [{ id: 'missing-source', reference: undefined }]);
});
