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

## Tests Added in This Increment

### Playwright browser acceptance tests

| Story | Spec file | Coverage |
| :--- | :--- | :--- |
| **US-5.3** | [`US-5.3-Mark-Settlement-Payment-As-Paid-Acceptance-test.spec.ts`](../../../acceptanceTests/US-5.3-Mark-Settlement-Payment-As-Paid-Acceptance-test.spec.ts) | Marking settlement payments as paid and confirming/rejecting them |
| **US-5.4** | [`US-5.4-Custom-Expense-Split-Acceptance-test.spec.ts`](../../../acceptanceTests/US-5.4-Custom-Expense-Split-Acceptance-test.spec.ts) | Custom expense split amounts and validation |
| **US-5.5** | [`US-5.5-Link-Expenses-To-Itenerary-Debt-Acceptance-test.spec.ts`](../../../acceptanceTests/US-5.5-Link-Expenses-To-Itenerary-Debt-Acceptance-test.spec.ts) | Linking expenses to itinerary events and displaying event badges |
| **US-5.6** | [`US-5.6-Expense-History-Per-Member-test.spec.ts`](../../../acceptanceTests/US-5.6-Expense-History-Per-Member-test.spec.ts) | Per-member expense history and balance breakdown |
| **US-6.2** | [`US-6.2-Member-Preferences-Acceptance-test.spec.ts`](../../../acceptanceTests/US-6.2-Member-Preferences-Acceptance-test.spec.ts) | Setting and viewing member trip preferences |

### Unit testing policy and evidence

Vitest covers business logic and server-action success and failure paths. In Iteration 4, unit and component tests were added for settlement payment confirmation, custom expense splitting, linking expenses to itinerary events, per-member expense history, in-app notifications, and member preferences. The CI coverage threshold remains 90% line coverage across the configured source set. [Contributing guide](https://github.com/MESW-LES-2627/les-project-group-2/blob/staging/CONTRIBUTING.md#running-unit-tests--coverage) · [Vitest settings](../../../vitest.config.ts)

## Database Tests

The clean database job runs the existing suites plus four new pgTAP suites added in Iteration 4:
- `settlement_payments.test.sql`
- `expense_custom_split.test.sql`
- `trip_member_preferences.test.sql`
- `trip_notifications.test.sql`
