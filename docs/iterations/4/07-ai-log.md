# AI Log

## Toolchain

The team used **Gemini 4 Hydrogen** and **GPT-6 Luna** during Iteration 4.

## Where AI Helped

AI assistants helped implement the six user stories across shared expenses, debt settlement confirmation, in-app notifications, and member preferences, as well as resolving merge conflicts and aligning database migrations and tests.

| Area | Pull requests / Branches | Work reviewed for the claim |
| :--- | :--- | :--- |
| Settlements & Expenses | [#107](https://github.com/MESW-LES-2627/les-project-group-2/pull/107), [#108](https://github.com/MESW-LES-2627/les-project-group-2/pull/108), [#110](https://github.com/MESW-LES-2627/les-project-group-2/pull/110), [#111](https://github.com/MESW-LES-2627/les-project-group-2/pull/111), [#112](https://github.com/MESW-LES-2627/les-project-group-2/pull/112) | Marking settlement payments as paid/confirmed, custom expense splits, linking expenses to itinerary events, and per-member expense history. |
| Notifications & Preferences | [#103](https://github.com/MESW-LES-2627/les-project-group-2/pull/103), [#109](https://github.com/MESW-LES-2627/les-project-group-2/pull/109) | Member trip preferences and in-app notifications with database triggers and RLS policies. |
| Documentation & CI | [PR #106](https://github.com/MESW-LES-2627/les-project-group-2/pull/106) | Updating product vision documentation and adapting Iteration 4 claim documentation. |

## Human Decision and Linked Change

- **Migration history preservation.** When merging `staging` into `45-us-61-in-app-notifications` and `feature/US-5.5-LinkExpenseToIteneraryEvent`, overlapping migration timestamps caused Migration Guard failures. Human reviewers and developers renumbered new migrations to preserve the immutable migration history on `staging`.
- **Post-merge test alignment.** After merging `staging` into `feature/US-5.5-LinkExpenseToIteneraryEvent`, the expense event badge and custom split tests were aligned with the updated expense schema and wording.
