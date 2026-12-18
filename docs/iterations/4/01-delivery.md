# Delivery, Environments and Product

This document groups the three context sections of the claim: what is being
delivered, where it runs, and which product milestone it belongs to.

## Delivery

- **Staging snapshot:** [`2735132f`](https://github.com/MESW-LES-2627/les-project-group-2/commit/2735132f), the merge of [PR #111](https://github.com/MESW-LES-2627/les-project-group-2/pull/111) on 17 December 2026. The snapshot includes all six [delivered stories](03-stories.md).
- **Tag:** `iter-4` (to be tagged on release).
- **Compare with the last tag:** [`iter-3...iter-4`](https://github.com/MESW-LES-2627/les-project-group-2/compare/iter-3...iter-4).
- **Production:** `main` is at [`5edb5d37`](https://github.com/MESW-LES-2627/les-project-group-2/commit/5edb5d37) (`iter-3`).

## Environments

- **Production:** [https://planit2.vercel.app](https://planit2.vercel.app)
- **Staging:** [https://planit2-staging.vercel.app](https://planit2-staging.vercel.app)
- **Pipelines:** [GitHub Actions](https://github.com/MESW-LES-2627/les-project-group-2/actions)
  - [`checks.yaml`](https://github.com/MESW-LES-2627/les-project-group-2/blob/staging/.github/workflows/checks.yaml) runs `Database`, `Lint and Format`, `npm test` (Vitest plus Playwright) and `Build` on pushes and pull requests to `main` and `staging`. `Migration Guard` runs on pull requests.
  - [`deploy.yml`](https://github.com/MESW-LES-2627/les-project-group-2/blob/staging/.github/workflows/deploy.yml) verifies migrations against a clean database, builds the application, runs `supabase db push --dry-run` and then applies migrations to the staging or production database before deploying to Vercel.
- **Environment isolation:** staging uses a dedicated Supabase project, so migrations and test data from the staging pipeline never touch production records.

## Product

- **Vision:** [Product Vision board](00-product-vision.md) / [Product Vision (Wiki)](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Business-Model#product-vision) / [Project Vision (README)](https://github.com/MESW-LES-2627/les-project-group-2/blob/main/README.md#project-vision)
- **MVP:** [Milestone 2: Minimum Viable Product (MVP)](https://github.com/MESW-LES-2627/les-project-group-2/milestone/2)
  - Outlined in [Wiki Features and Assumptions](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Business-Model#features-and-assumptions) and [Epics & User Stories](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Epics-and-User-Stories).
- **Iteration focus:** complete debt settlement confirmation, custom expense splits, linking expenses to itinerary events, per-member expense history, in-app notifications, and member trip preferences.
