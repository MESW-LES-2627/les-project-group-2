# Retrospective — Iteration 3

## Want to do differently

- **Try feature combinations during PR review.** For map changes, ask the reviewer to try a path that crosses feature boundaries, such as selecting a timeline event with a filter active or switching pins with a comment draft open. Those were the two cases that needed a follow-up this sprint. [PR #99](https://github.com/MESW-LES-2627/les-project-group-2/pull/99)
- **Check the test result alongside the deployment.** The pin-edit browser test passed on the timeline PR and failed on staging because a forced click sometimes hit the map background. The same commit deployed successfully because Checks and Deploy run independently. Before using a staging build for review, confirm both runs passed for that commit. [Failed staging check](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47222944040) · [Deployment for the same commit](https://github.com/MESW-LES-2627/les-project-group-2/actions/runs/47222944239) · [Test fix in PR #98](https://github.com/MESW-LES-2627/les-project-group-2/pull/98)

## What went well

- **We worked together on the two carried-over stories.** Pin categories (US-3.4) and pin comments (US-3.6) ended Iteration 2 in Ready without pull requests. Cássia Chagas kept ownership, and Gonçalo Sousa helped implement both. Both stories reached review, merged into staging, and moved to Done this sprint. [Iteration 2 retrospective](../2/06-retrospective.md) · [Pin categories PR](https://github.com/MESW-LES-2627/les-project-group-2/pull/87) · [Pin comments PR](https://github.com/MESW-LES-2627/les-project-group-2/pull/88)
- **We tested the stories as part of the feature work.** All nine delivered stories have Playwright checks. A human reviewer also found two cases the checks had missed. An unsent comment carried over when switching pins, and a map filter could hide the marker for a selected timeline event. Both fixes merged with regression tests. [Story and test links](03-stories.md) · [Review fixes in PR #99](https://github.com/MESW-LES-2627/les-project-group-2/pull/99)

## Puzzles

- **Should staging wait for green checks before deploying?** An independent deploy lets the team try a build quickly. Waiting for Checks would make it easier to tell which staging build is ready for sprint review.

## Proposed Improvements

- Making sure the UI is relatively consistent throughout the app.
- Continue to improve the CI/CD of the app.
