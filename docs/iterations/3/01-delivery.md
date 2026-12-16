# Delivery, Environments and Product

This document groups the three context sections of the claim: what is being
delivered, where it runs, and which product milestone it belongs to.

## Delivery

- **Staging snapshot:** [`d731ce44`](https://github.com/MESW-LES-2627/les-project-group-2/commit/d731ce44beb370486384adac2033bf57092daedd), the merge of [PR #99](https://github.com/MESW-LES-2627/les-project-group-2/pull/99) on 4 December 2026. The snapshot includes all nine [delivered stories](03-stories.md) and both review fixes.
- **Tag:** [`iter-3`](https://github.com/MESW-LES-2627/les-project-group-2/tree/iter-3).
- **Compare with the last tag:** [`iter-2...iter-3`](https://github.com/MESW-LES-2627/les-project-group-2/compare/iter-2...iter-3).
- **Production:** `main` was at [`42632d79`](https://github.com/MESW-LES-2627/les-project-group-2/commit/42632d79bfccbf2d2a6e0ba685481c09d128a77e), with a successful [production deployment](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47212048975). The staging snapshot above is the verified Iteration 3 increment.

## Environments

- **Production:** [https://planit2.vercel.app](https://planit2.vercel.app)
- **Staging:** [https://planit2-staging.vercel.app](https://planit2-staging.vercel.app)
- **Deployment status:** [Deploy](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47325036828) and [Checks](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47325036237) passed on [`d731ce44`](https://github.com/MESW-LES-2627/les-project-group-2/commit/d731ce44beb370486384adac2033bf57092daedd).
- **Pipelines:** [GitHub Actions](https://github.com/MESW-LES-2627/les-project-group-2/actions)
  - [`checks.yaml`](https://github.com/MESW-LES-2627/les-project-group-2/blob/staging/.github/workflows/checks.yaml) runs `Database`, `Lint and Format`, `npm test` (Vitest plus Playwright) and `Build` on pushes and pull requests to `main` and `staging`. `Migration Guard` runs on pull requests.
  - [`deploy.yml`](https://github.com/MESW-LES-2627/les-project-group-2/blob/staging/.github/workflows/deploy.yml) verifies migrations against a clean database, builds the application, runs `supabase db push --dry-run` and then applies migrations to the staging or production database before deploying to Vercel.
- **Environment isolation:** staging uses a dedicated Supabase project, so migrations and test data from the staging pipeline never touch production records.

The Checks and Deploy workflows run separately on branch pushes. The staging commit that merged the timeline passed deployment while its Playwright check failed. The team reproduced the failure, merged the test fix after PR checks passed, and verified the next staging run. [Failed Checks](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47222944040) · [Deploy for the same commit](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47222944239) · [PR #98](https://github.com/MESW-LES-2627/les-project-group-2/pull/98)

## Product

- **Vision:** [Product Vision board](00-product-vision.md) / [Product Vision (Wiki)](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Business-Model#product-vision) / [Project Vision (README)](https://github.com/MESW-LES-2627/les-project-group-2/blob/main/README.md#project-vision)
- **MVP:** [Milestone 2: Minimum Viable Product (MVP)](https://github.com/MESW-LES-2627/les-project-group-2/milestone/2)
  - Outlined in [Wiki Features and Assumptions](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Business-Model#features-and-assumptions) and [Epics & User Stories](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Epics-and-User-Stories).
- **Iteration focus:** turn confirmed places into a schedule members can follow, and give the group a shared record of expenses and who owes whom.
