# ESTA

**Esophagectomy Preoperative Stress Tolerance Assessment** is an unvalidated educational and research prototype. Use fictional examples only. It displays selections and counts and provides a traceable audit of the historical draft.

## Open locally

Use Node.js 24 or later. From the repository directory run:

```sh
npm start
```

Open [the local prototype](http://127.0.0.1:4173/). Runtime files require no installation and load over HTTP. Once the app loads, all three views work offline in that tab. Reloading clears selections. A new offline load is outside 0.1.0’s scope.

## Verify

```sh
npm ci
npx playwright-core install chromium
npm test
```

The development-only browser dependency is Playwright Core. Run `npm run test:unit` for the six data and logic tests. The browser suite uses Chromium and a loopback server and exercises a GitHub Pages-style project path. [Implementation report](implementation-report.md)

## Review and release

- Read the [content and evidence audit](docs/evidence-review.md) and [original checklist](docs/original-checklist.md).
- See the [methodology](docs/methodology.md), [clinical validation plan](docs/clinical-validation-plan.md), and [regulatory assessment](docs/regulatory-assessment.md). Software test results provide no clinical validation.
- After human approval of the audited revision, connect the independent repository to GitHub and make the approved content public. Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. Run **Deploy ESTA to GitHub Pages** from `main` with the audit approval input selected. The workflow tests first, then uploads the public static files and emits the Pages URL. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- Confirm the deployed URL opens and repeats the default, selection, and reset flow. Set the release tag and update the citation metadata when the remote and project credit are confirmed.

## Licensing

The original software code uses the [MIT license](LICENSE). The historical checklist is preserved as supplied draft material, with public redistribution subject to the source owner’s approval. External publications and guidelines retain their respective rights.
