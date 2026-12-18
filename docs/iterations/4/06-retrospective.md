# Retrospective — Iteration 4

## Want to do differently

- **Coordinate migration timestamps early across concurrent branches.** Multiple feature branches (US-5.3, US-5.4, US-5.5, US-6.1) added Supabase migrations in parallel, which required renumbering and preserving immutable migration history when merging `staging`. Coordinating migration timestamps or merging earlier reduces rebase friction.

## What went well

- **Completed the remaining Epic 5 and Epic 6 stories.** The six planned stories shipped with five dedicated Playwright specs, unit tests, and four pgTAP database suites. In-app notifications are covered by Vitest and pgTAP. [Story evidence](03-stories.md#delivered-stories)
- **Migration Guard caught history issues before merge.** The automated migration guard flagged out-of-order and modified migrations during PR integration, keeping the clean database rebuild reliable.

## Puzzles

- **Balancing parallel feature branches on shared modules.** Several stories touched the shared expenses and settlements components at the same time, requiring careful merge conflict resolution and test alignment.

## Proposed Improvements

- Keep PRs smaller and merge to `staging` more frequently when multiple stories touch shared components or database migrations.
- Continue to improve the CI/CD and UI consistency across the app.
