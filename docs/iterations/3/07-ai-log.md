# AI Log

## Toolchain

The team used **Gemini 4 Hydrogen** and **GPT-6 Luna** during Iteration 3.

## Where AI Helped

Gemini helped implement user stories across the map, itinerary, and shared expenses. ChatGPT helped check acceptance criteria in Chromium against local Supabase and compare local results with GitHub Actions.

| Area | Pull requests | Work reviewed for the claim |
| :--- | :--- | :--- |
| Map and comments | [#87](https://github.com/MESW-LES-2627/les-project-group-2/pull/87), [#88](https://github.com/MESW-LES-2627/les-project-group-2/pull/88), [#93](https://github.com/MESW-LES-2627/les-project-group-2/pull/93), [#94](https://github.com/MESW-LES-2627/les-project-group-2/pull/94) | Pin categories, comment authorship and deletion, map bounds, and how the day and category filters work together. |
| Itinerary | [#92](https://github.com/MESW-LES-2627/les-project-group-2/pull/92), [#95](https://github.com/MESW-LES-2627/les-project-group-2/pull/95), [#96](https://github.com/MESW-LES-2627/les-project-group-2/pull/96) | Assigning confirmed places to days, saving times and manual order, and showing events and empty days in the timeline. |
| Expenses | [#89](https://github.com/MESW-LES-2627/les-project-group-2/pull/89), [#90](https://github.com/MESW-LES-2627/les-project-group-2/pull/90) | Recording shared costs, splitting them in cents, and recalculating balances and suggested payments when expenses change. |
| Testing and delivery | [#86](https://github.com/MESW-LES-2627/les-project-group-2/pull/86), [#82](https://github.com/MESW-LES-2627/les-project-group-2/pull/82), [#98](https://github.com/MESW-LES-2627/les-project-group-2/pull/98) | Syncing the staging baseline, updating the testing guide on `main`, and stabilizing the pin-edit and pin-delete browser tests. |

## Human Decision and Linked Change

- **Pin comments.** The AI implementation reused an unsent comment draft when switching directly between pins. A human reviewer caught the error and instructed ChatGPT to start a fresh draft when a different pin is selected. ChatGPT reset the comments panel on pin changes and added a regression test. [Original PR #88](https://github.com/MESW-LES-2627/les-project-group-2/pull/88) · [Fix in PR #99](https://github.com/MESW-LES-2627/les-project-group-2/pull/99)
- **Itinerary timeline.** The AI implementation centered the map on a selected event even when a day or category filter hid its marker. A human reviewer caught the error and instructed ChatGPT to make the selected marker visible. ChatGPT cleared only the filters that hid the marker and added a regression test. [Original PR #96](https://github.com/MESW-LES-2627/les-project-group-2/pull/96) · [Fix in PR #99](https://github.com/MESW-LES-2627/les-project-group-2/pull/99)

Both fixes merged into `staging` in PR #99. Before merge, all 721 Vitest tests and five targeted Chromium tests passed locally. [Staging merge](https://github.com/MESW-LES-2627/les-project-group-2/commit/d731ce44beb370486384adac2033bf57092daedd) · [Staging deployment](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47325036828)

## Concrete Misses

- **The timeline PR checks missed a flaky click.** The timeline PR's browser run passed with the same test and application files that later ran on `staging`. On `staging`, the pin-edit test timed out waiting for **Edit** after a forced click landed on the map background and opened **New Pin**. PR #98 changed the edit and delete tests to use normal clicks so Playwright waits for the intended marker to receive the click. [Passing PR test job](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47221036321/job/144663031207) · [Failing staging test job](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47222944040/job/144673297345) · [Fix in PR #98](https://github.com/MESW-LES-2627/les-project-group-2/pull/98/files)
