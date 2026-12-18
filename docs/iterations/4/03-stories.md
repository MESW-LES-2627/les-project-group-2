# Stories in This Increment

Tracked in [Milestone 2: Minimum Viable Product (MVP)](https://github.com/MESW-LES-2627/les-project-group-2/milestone/2).

## Summary

Six stories and 23 story points were delivered across two epics. All six story pull requests merged into `staging` by [`2735132f`](https://github.com/MESW-LES-2627/les-project-group-2/commit/2735132f). Five stories added dedicated Playwright specs. US-6.1 added Vitest and pgTAP coverage.

| Epic | Stories | Points | What the group can now do |
| :--- | :--- | ---: | :--- |
| **Epic 5: Shared Expenses and Debt Confirmation** | US-5.3, US-5.4, US-5.5, US-5.6 | 12 | Mark and confirm settlement payments, split expenses with custom amounts, link expenses to itinerary events, and view per-member expense history. |
| **Epic 6: Collaboration, Notifications and Preferences** | US-6.1, US-6.2 | 11 | Receive in-app notifications for trip activity and share personal trip preferences with the group. |
| **Total** | 6 | 23 | |

## Delivered Stories

| Story | Issue | Points | Pull request | Test evidence | Outcome |
| :--- | :--- | ---: | :--- | :--- | :--- |
| **US-5.3: Mark Settlement Payment as Paid** | [#40](https://github.com/MESW-LES-2627/les-project-group-2/issues/40) | 5 | [PR #107](https://github.com/MESW-LES-2627/les-project-group-2/pull/107) | [Playwright spec](../../../acceptanceTests/US-5.3-Mark-Settlement-Payment-As-Paid-Acceptance-test.spec.ts) | Debtors can mark a settlement payment as paid. Creditors or the organizer can confirm or reject it, updating remaining balances. |
| **US-5.4: Custom Expense Split** | [#41](https://github.com/MESW-LES-2627/les-project-group-2/issues/41) | 3 | [PR #108](https://github.com/MESW-LES-2627/les-project-group-2/pull/108) | [Playwright spec](../../../acceptanceTests/US-5.4-Custom-Expense-Split-Acceptance-test.spec.ts) | Members can split expenses equally or use custom amounts or percentages that cover the total. |
| **US-5.5: Link Expense to Itinerary Event** | [#42](https://github.com/MESW-LES-2627/les-project-group-2/issues/42) | 2 | [PR #111](https://github.com/MESW-LES-2627/les-project-group-2/pull/111) | [Playwright spec](../../../acceptanceTests/US-5.5-Link-Expenses-To-Itenerary-Debt-Acceptance-test.spec.ts) | Expenses can be linked to confirmed itinerary events and show an event badge. |
| **US-5.6: Expense History per Member** | [#43](https://github.com/MESW-LES-2627/les-project-group-2/issues/43) | 2 | [PR #110](https://github.com/MESW-LES-2627/les-project-group-2/pull/110) | [Playwright spec](../../../acceptanceTests/US-5.6-Expense-History-Per-Member-test.spec.ts) | Members can inspect per-member expense history, amounts paid, shares owed, and net balances. |
| **US-6.1: In-App Notifications** | [#45](https://github.com/MESW-LES-2627/les-project-group-2/issues/45) | 8 | [PR #109](https://github.com/MESW-LES-2627/les-project-group-2/pull/109) | [Vitest actions](../../../tests/notifications-actions.test.ts), [Vitest component](../../../tests/notification-bell.test.tsx), [pgTAP suite](../../../supabase/tests/trip_notifications.test.sql) | Members receive in-app notifications for trip events such as confirmed settlement payments, with read/unread state. |
| **US-6.2: Member Preferences** | [#46](https://github.com/MESW-LES-2627/les-project-group-2/issues/46) | 3 | [PR #103](https://github.com/MESW-LES-2627/les-project-group-2/pull/103) | [Playwright spec](../../../acceptanceTests/US-6.2-Member-Preferences-Acceptance-test.spec.ts) | Members can set and update personal trip preferences visible to the trip group. |

## Quality Work

| Work | Pull Request | Status | Notes |
| :--- | :--- | :--- | :--- |
| Browser acceptance coverage | [PR #103](https://github.com/MESW-LES-2627/les-project-group-2/pull/103), [PR #107](https://github.com/MESW-LES-2627/les-project-group-2/pull/107), [PR #108](https://github.com/MESW-LES-2627/les-project-group-2/pull/108), [PR #110](https://github.com/MESW-LES-2627/les-project-group-2/pull/110), [PR #111](https://github.com/MESW-LES-2627/les-project-group-2/pull/111) | Merged | Added five Playwright acceptance specs for the new stories. |
| Database regression coverage | [PR #103](https://github.com/MESW-LES-2627/les-project-group-2/pull/103), [PR #107](https://github.com/MESW-LES-2627/les-project-group-2/pull/107), [PR #108](https://github.com/MESW-LES-2627/les-project-group-2/pull/108), [PR #109](https://github.com/MESW-LES-2627/les-project-group-2/pull/109) | Merged | Added pgTAP suites: `trip_member_preferences.test.sql`, `settlement_payments.test.sql`, `expense_custom_split.test.sql`, and `trip_notifications.test.sql`. |
| Expense wording & migration history fixes | [PR #112](https://github.com/MESW-LES-2627/les-project-group-2/pull/112), [PR #109](https://github.com/MESW-LES-2627/les-project-group-2/pull/109) | Merged | Aligned expense wording and preserved immutable migration history across concurrent feature branches. |
