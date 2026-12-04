# How to Run the Tests

Documented in [README and Local Development Setup](https://github.com/MESW-LES-2627/les-project-group-2/blob/main/README.md#local-development-setup)
and in [CONTRIBUTING.md](https://github.com/MESW-LES-2627/les-project-group-2/blob/staging/CONTRIBUTING.md).

## Commands

```bash
# Run all tests: Vitest (unit + component + acceptance) and Playwright (browser)
npm test

# Run only the Vitest suite
npm run test:unit

# Run only the Playwright browser suite
npm run test:acceptance

# Install the Playwright Chromium browser once per machine
npx playwright install chromium

# Run linting
npm run lint

# Run the production build
npm run build

# With Docker running: start local Supabase and apply pending migrations
npm run db:start
npx supabase migration up --local

# Run the committed PostgreSQL tests (pgTAP)
npx supabase test db
```

## Current Results

Recorded by [Checks](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47325036237) for staging commit [`d731ce44`](https://github.com/MESW-LES-2627/les-project-group-2/commit/d731ce44beb370486384adac2033bf57092daedd).

| Check | Result |
| :--- | :--- |
| **Vitest files** | 87 passed |
| **Vitest tests** | 721 passed |
| **Playwright tests** | 82 passed |
| **Total application tests** | 803 passed |
| **Line coverage** | 95.52% |
| **Statement coverage** | 94.28% |
| **Branch coverage** | 86.59% |
| **Function coverage** | 94.62% |
| **Lint** | Pass |
| **Migration Guard** | Skipped on the staging push. [Passed on PR #99](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47323271416). |
| **Database** | Pass, 57 pgTAP checks across 5 files |
| **Build** | Pass |
| **Staging Checks** | Pass |
| **Staging deploy** | [Deploy](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47325036828) succeeded |

After PR #96 merged, the [staging Test job](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47222944040/job/144673297345) timed out waiting for the Edit button in US-3.5. Local repetition reproduced the failure. The forced marker click sometimes hit the map background and opened New Pin. [PR #98](https://github.com/MESW-LES-2627/les-project-group-2/pull/98) switched the edit and delete tests to normal clicks. The corrected spec passed 30 local runs across its three cases, and the full staging suite passed after the fix merged.

## Tests Added in This Increment

### Playwright browser acceptance tests

| Story | Spec file | Coverage |
| :--- | :--- | :--- |
| **US-3.4** | [`US-3.4-Categorize-Pins-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-3.4-Categorize-Pins-Acceptance-test.spec.ts) | Category selection and map markers |
| **US-3.6** | [`US-3.6-Comment-On-Pin-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-3.6-Comment-On-Pin-Acceptance-test.spec.ts) | Comment authorship, dates and author-only deletion |
| **US-4.1** | [`US-4.1-Assign-Confirmed-Spots-To-Itinerary-Days-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-4.1-Assign-Confirmed-Spots-To-Itinerary-Days-Acceptance-test.spec.ts) | Assigning and moving confirmed spots |
| **US-4.2** | [`US-4.2-Filter-Map-View-by-Day-And-Auto-Fit-Bounds-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-4.2-Filter-Map-View-by-Day-And-Auto-Fit-Bounds-Acceptance-test.spec.ts) | Day filtering, bounds and restoring all days |
| **US-4.3** | [`US-4.3-Chronological-Itinerary-Timeline-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-4.3-Chronological-Itinerary-Timeline-Acceptance-test.spec.ts) | Event details, chronological and empty days, and map centering |
| **US-4.4** | [`US-4.4-Schedule-And-Reorder-Events-Within-A-Day-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-4.4-Schedule-And-Reorder-Events-Within-A-Day-Acceptance-test.spec.ts) | Start times and manual ordering |
| **US-4.5** | [`US-4.5-Filter-Map-By-Category-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-4.5-Filter-Map-By-Category-Acceptance-test.spec.ts) | Category and day filters together |
| **US-5.1** | [`US-5.1-Log-Shared-Expense-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-5.1-Log-Shared-Expense-Acceptance-test.spec.ts) | Logging and splitting expenses |
| **US-5.2** | [`US-5.2-View-Simplified-Debt-Settlements-Acceptance-test.spec.ts`](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-5.2-View-Simplified-Debt-Settlements-Acceptance-test.spec.ts) | Balances and suggested payments |

### Unit testing policy and evidence

Vitest covers business logic and server-action success and failure paths. The most relevant checks for this increment cover comment permissions, itinerary ordering, expense splitting in cents, and debt settlement. Unit tests exercise these rules without a live browser or database. Playwright covers user flows with deterministic test data, and pgTAP checks database policies and constraints. The CI coverage threshold is 90% line coverage across the configured source set, and the contributing guide sets the same target for new business logic and services. Playwright and pgTAP have their own results outside the Vitest coverage metric. [Contributing guide](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/CONTRIBUTING.md#running-unit-tests--coverage) · [Vitest settings](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/vitest.config.ts)

These suites arrived in the feature PRs alongside their implementations. The counts come from the [staging test run](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47325036237).

| Logic | Feature evidence | Tests passed |
| :--- | :--- | ---: |
| Pin-comment server actions and failure handling | [PR #88](https://github.com/MESW-LES-2627/les-project-group-2/pull/88) · [test commit](https://github.com/MESW-LES-2627/les-project-group-2/commit/23c81957) | 15 |
| Itinerary ordering | [PR #95](https://github.com/MESW-LES-2627/les-project-group-2/pull/95) · [test commit](https://github.com/MESW-LES-2627/les-project-group-2/commit/deacd32e) | 5 |
| Expense split and balance calculations | [PR #89](https://github.com/MESW-LES-2627/les-project-group-2/pull/89) · [test commit](https://github.com/MESW-LES-2627/les-project-group-2/commit/9a6c5643) | 24 |
| Settlement solver, including large groups | [PR #90](https://github.com/MESW-LES-2627/les-project-group-2/pull/90) · [test commit](https://github.com/MESW-LES-2627/les-project-group-2/commit/e638bf7c) | 16 |

PR #99 added two regression tests in the same patch as the fixes for comment drafts and timeline marker visibility. [Fix and tests](https://github.com/MESW-LES-2627/les-project-group-2/pull/99/files)

## Database Tests

The clean database job ran the existing candidate-window suite plus `pin_categories.test.sql`, `pin_comments.test.sql`, `trip_expenses.test.sql` and `pin_itinerary_schedule.test.sql`. The new suites cover valid pin categories, comment access and deletion, expense splitting and access rules, and itinerary scheduling constraints and cleanup.
