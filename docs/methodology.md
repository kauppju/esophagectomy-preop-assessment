# ESTA methodology

ESTA v0.1.0 is an unvalidated educational and research prototype for fictional examples. The assessment displays manual selections and category counts. It produces no clinical classification, probability, or recommendation.

## Historical decision hypothesis

The following three lines are reproduced verbatim from the [original checklist](original-checklist.md) for historical scrutiny. These rules are unvalidated hypotheses and are absent from the application logic.

- Any 1 🔴 = **absolute stop (ASA IV)**
- 2 🟡 = **MDT + anesthesia discussion**
- ≥3 🟡 = **functionally ASA IV**

The draft omits handling for some states and combinations. It also conflates surgical candidacy with ASA physical status. ASA classification is a clinical assessment of physical status. A count of traffic-light selections provides no basis for assigning ASA IV or withholding an operation. [ASA statement](https://doi.org/10.1097/ao9.0000000000000002)

## Data and display

- The historical file retains the source text and bibliography. The 27 original category rows are displayed verbatim. Comma-delimited or logically linked terms remain within their original row, with separately identified evidence entries for distinct findings where possible.
- `data/domains.json` holds display names, draft rows and domain notes. `data/evidence-map.json` holds stable finding IDs and evidence annotations. `data/references.json` holds reference IDs, links and claim-level summaries.
- Evidence status describes the underlying construct. All draft categories have separate **unvalidated** status. Current metadata records a desk review date and pending human clinical review.
- Unknown is an explicit initial or selectable state. The summary counts and lists the nine selections. It preserves conflicting measurements as a discussion issue in the source notes. ESTA implements no thresholds or clinical conflict-resolution rules.
- The prototype has no persistence for selections. Document links and external reference pages require connectivity if they have not already been obtained separately.

See [evidence review](evidence-review.md) and [clinical validation plan](clinical-validation-plan.md).
