# CLAIM: Iteration 4

> **Group 2 — PlanIt!**
>
> **Increment / Milestone:** Iteration 4

---

## Permalinks We Follow

| Item | Link | Notes |
| :--- | :--- | :--- |
| **This tag** | `iter-4` | Iteration 4 release |
| **Compare with the last tag** | [`iter-3...iter-4`](https://github.com/MESW-LES-2627/les-project-group-2/compare/iter-3...iter-4) | Changes since Iteration 3 |
| **Production** | [https://planit2.vercel.app](https://planit2.vercel.app) | Live production deployment on Vercel (auto-deployed from `main`) |
| **Staging** | [https://planit2-staging.vercel.app](https://planit2-staging.vercel.app) | Live staging preview deployment on Vercel (auto-deployed from `staging`) with a dedicated staging Supabase database |
| **Pipeline** | [GitHub Actions Pipelines](https://github.com/MESW-LES-2627/les-project-group-2/actions) | [Checks workflow](https://github.com/MESW-LES-2627/les-project-group-2/blob/staging/.github/workflows/checks.yaml) & [Deploy workflow](https://github.com/MESW-LES-2627/les-project-group-2/blob/staging/.github/workflows/deploy.yml) |
| **MVP** | [Milestone 2: Minimum Viable Product (MVP)](https://github.com/MESW-LES-2627/les-project-group-2/milestone/2) | [Business Model & Features (Wiki)](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Business-Model#features-and-assumptions) · [Epics & User Stories (Wiki)](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Epics-and-User-Stories) |
| **Vision** | [Product Vision board](00-product-vision.md) | Vision, target group, needs, product and business goals. Also in the [Wiki](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Business-Model#product-vision) and the [README](https://github.com/MESW-LES-2627/les-project-group-2/blob/main/README.md#project-vision) |
| **Stories in this increment** | [Stories in this increment](03-stories.md) | Milestone 2 stories delivered in Iteration 4, with pull requests and evidence |
| **How to run the tests** | [How to run the tests](04-testing.md) | Commands, current results and the tests added in this increment |
| **Retrospective** | [Retrospective](06-retrospective.md) | Lessons learned and next process improvements |
| **AI log** | [AI log](07-ai-log.md) | AI toolchain interventions and review notes |
| **Team artefacts** | [Team artefacts](05-team-artefacts.md) | Definition of Done, architecture configs, migrations and workflows |

---

## Claim Structure

| # | Document | Main structure section(s) it contains |
| :--- | :--- | :--- |
| — | [This page](CLAIM.md) | Header, permalinks, reading guide and board |
| 00 | [Product vision](00-product-vision.md) | Product Vision Board: vision, target group, needs, product and business goals |
| 01 | [Delivery, environments and product](01-delivery.md) | Delivery · Environments · Product |
| 02 | [What runs on this tag](02-what-runs.md) | What Runs on This Tag |
| 03 | [Stories in this increment](03-stories.md) | Stories in This Increment |
| 04 | [How to run the tests](04-testing.md) | How to Run the Tests |
| 05 | [Team artefacts](05-team-artefacts.md) | Team Artefacts |
| 06 | [Retrospective](06-retrospective.md) | Retrospective |
| 07 | [AI log](07-ai-log.md) | AI Log |

---

## At a Glance

| Item | Value |
| :--- | :--- |
| **Staging snapshot** | [`2735132f`](https://github.com/MESW-LES-2627/les-project-group-2/commit/2735132f) |
| **User stories delivered** | [Six stories and 23 story points](03-stories.md#summary) across Epics 5 and 6 |
| **Quality work delivered** | Five Playwright acceptance specs and four pgTAP suites (`settlement_payments`, `expense_custom_split`, `trip_member_preferences`, `trip_notifications`). |
| **Application tests** | 842 Vitest passed (97 files) · Playwright acceptance suite in `acceptanceTests/` |
| **Line coverage** | >90% (enforced by Vitest CI threshold) |
| **Lint** | Passed (`npm run lint`) |
| **Staging pipeline** | [GitHub Actions](https://github.com/MESW-LES-2627/les-project-group-2/actions) (`Checks` and `Deploy` on `staging` [`2735132f`](https://github.com/MESW-LES-2627/les-project-group-2/commit/2735132f)) |

---

## Board

**Start of Iteration 4**

![Iteration 4 board at sprint start](sprint_beggining.jpeg)

**End of Iteration 4**

![Iteration 4 board at sprint closeout](sprint_end.jpeg)

See the live [LES Project Group 2 board](https://github.com/orgs/MESW-LES-2627/projects/4).
