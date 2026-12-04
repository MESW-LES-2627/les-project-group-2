# What Runs on This Tag

The nine MVP stories and their review fixes were verified on [staging](https://planit2-staging.vercel.app) at [`d731ce44`](https://github.com/MESW-LES-2627/les-project-group-2/commit/d731ce44beb370486384adac2033bf57092daedd).

## 1. Categorize Pins (US-3.4)

Choose Stay, Visit, Activity, Food or Meeting Point when creating a pin from the map or search. Each category has a distinct marker and a legend entry. The migration maps older category values to the new set. [PR #87](https://github.com/MESW-LES-2627/les-project-group-2/pull/87).

## 2. Comment on a Pin (US-3.6)

Trip members can add comments to a pin and see the author and date. Authors can delete their own comments. Switching pins starts a fresh draft. [Draft fix in PR #99](https://github.com/MESW-LES-2627/les-project-group-2/pull/99) · [PR #88](https://github.com/MESW-LES-2627/les-project-group-2/pull/88).

## 3. Assign Confirmed Spots to Itinerary Days (US-4.1)

The organizer can assign confirmed spots to locked itinerary days, move them between days or return them to Unassigned. Members can see the saved assignments. [PR #92](https://github.com/MESW-LES-2627/les-project-group-2/pull/92).

## 4. Filter Map View by Day and Auto-Fit Bounds (US-4.2)

Selecting an itinerary day shows its confirmed spots and fits the map to them. All days restores the unfiltered confirmed spots. [PR #93](https://github.com/MESW-LES-2627/les-project-group-2/pull/93).

## 5. Itinerary Timeline (US-4.3)

The timeline groups confirmed events by day, includes empty days and shows saved start times. Selecting an event centers the map and clears any day or category filter that would hide its marker. [Marker fix in PR #99](https://github.com/MESW-LES-2627/les-project-group-2/pull/99) · [PR #96](https://github.com/MESW-LES-2627/les-project-group-2/pull/96).

## 6. Schedule and Reorder Events Within a Day (US-4.4)

The organizer can set or clear a start time and drag untimed events into a saved order. Timed events appear first in time order. Removing a day assignment clears its schedule data. [PR #95](https://github.com/MESW-LES-2627/les-project-group-2/pull/95).

## 7. Filter Map by Category (US-4.5)

Select one or more categories in the map legend or clear the selection with All. When a day is selected, pins must match both filters. [PR #94](https://github.com/MESW-LES-2627/les-project-group-2/pull/94).

## 8. Log a Shared Expense (US-5.1)

Record the amount, payer and participants, with all members selected by default. Shares are split in cents so they add up to the expense. The payer or organizer can edit or delete the expense. [PR #89](https://github.com/MESW-LES-2627/les-project-group-2/pull/89).

## 9. View Simplified Debt Settlements (US-5.2)

See each member’s net balance and suggested payments. Settlements recalculate after expense changes. The solver finds a minimum payment list for up to 18 nonzero balances and uses a greedy fallback for larger groups. [PR #90](https://github.com/MESW-LES-2627/les-project-group-2/pull/90).

## MVP walkthrough

- **Plan a day.** In a trip with locked dates, assign a confirmed place to a day, set its start time, and select it from the timeline. Check that the map shows its marker even if the current filter would hide it. [Itinerary browser check](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-4.3-Chronological-Itinerary-Timeline-Acceptance-test.spec.ts) · [Filter regression](https://github.com/MESW-LES-2627/les-project-group-2/pull/99/files)
- **Split a cost.** Record an expense with a payer and participants, open balances, and edit the expense to see the suggested payments recalculate. [Settlement browser check](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/acceptanceTests/US-5.2-View-Simplified-Debt-Settlements-Acceptance-test.spec.ts)

**Remaining product debt.** For trips with more than 18 nonzero balances, the solver uses a greedy fallback and can suggest more payments than the minimum. The balances still settle to zero. [Solver](https://github.com/MESW-LES-2627/les-project-group-2/blob/d731ce44beb370486384adac2033bf57092daedd/utils/settlements.ts)
