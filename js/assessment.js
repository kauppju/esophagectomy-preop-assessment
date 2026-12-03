export const states = Object.freeze([
  { id: 'green', label: 'Green' },
  { id: 'amber', label: 'Amber' },
  { id: 'red', label: 'Red' },
  { id: 'unknown', label: 'Unknown', optionLabel: 'Unknown / not assessed' },
].map(Object.freeze));

export function createAssessment(domains) {
  const values = new Map(domains.map(({ id }) => [id, 'unknown']));

  return {
    select(domainId, stateId) {
      if (!values.has(domainId) || !states.some(({ id }) => id === stateId)) {
        throw new RangeError('Select a known domain and a known state.');
      }
      values.set(domainId, stateId);
    },

    reset() {
      for (const id of values.keys()) values.set(id, 'unknown');
    },

    getSummary() {
      const counts = Object.fromEntries(states.map(({ id }) => [id, 0]));
      const selections = domains.map(({ id, name }) => {
        const state = values.get(id);
        counts[state] += 1;
        return { id, name, state };
      });
      return {
        counts,
        selections,
        unresolved: selections.filter(({ state }) => state === 'unknown'),
      };
    },
  };
}

export function evidenceForRow(rowId, criteria, references) {
  return criteria.filter(({ rowId: id }) => id === rowId).map((criterion) => ({
    ...criterion,
    sources: criterion.referenceIds.map((id) => ({ id, reference: references.get(id) })),
  }));
}
