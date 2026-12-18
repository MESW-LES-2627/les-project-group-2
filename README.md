# PlanIt!

PlanIt! gives groups of friends one shared workspace to agree on dates, decide where to go, build an itinerary, and split trip costs.

---

## Live Application & Environments

- **Production:** [https://planit2.vercel.app](https://planit2.vercel.app) (auto-deployed from `main`)
- **Staging:** [https://planit2-staging.vercel.app](https://planit2-staging.vercel.app) (auto-deployed from `staging`)

---

## Project Vision

Trip details can get scattered across group chats, leaving members unsure who is available, which places made the plan, or who owes what. PlanIt! keeps those decisions and their outcomes visible to everyone in the trip. [Product Vision Board](docs/iterations/4/00-product-vision.md)

---

## Key Features

| Feature Area | Description |
| :--- | :--- |
| **Trip workspaces** | Create a trip, invite members by link or code, and manage organizer and member roles. |
| **Dates and availability** | Propose travel windows, collect availability, and use ranked date suggestions before locking the trip dates. |
| **Map and place decisions** | Search for places, add categorized pins, vote or comment on proposals, and confirm spots for the itinerary. |
| **Itinerary** | Assign confirmed spots to days, schedule and reorder events, and explore the plan on a timeline or a filtered map. |
| **Expenses and settlements** | Split costs equally, by amount, or by percentage. Link expenses to itinerary events, see your expense history, and confirm settlement payments. |
| **Preferences and notifications** | Share budget ranges and activity preferences, see a group summary, and receive in-app updates about trip activity. |

## Iteration History

| Claim | What the iteration delivered |
| :--- | :--- |
| [Iteration 0](docs/iterations/0/claim.md) | Vertical prototype with sign-up and sign-in, an interactive map, place search, and pin dropping. |
| [Iteration 1](docs/iterations/1/claim.md) | Shared trip workspaces, member invites and management, pin voting, candidate dates, and availability. |
| [Iteration 2](docs/iterations/2/claim.md) | Date suggestions and locking, organizer transfer, pin confirmation and editing, and expanded browser acceptance coverage. |
| [Iteration 3](docs/iterations/3/CLAIM.md) | Pin categories and comments, daily itinerary scheduling and filters, shared expenses, and simplified settlements. |
| [Iteration 4](docs/iterations/4/CLAIM.md) | Custom splits, settlement payment confirmation, itinerary-linked expenses, personal expense history, in-app notifications, and member preferences. |

---

## Documentation & Wiki

Detailed specifications, requirements, user stories, and architecture records are hosted on our GitHub Wiki:

- 📖 **[Project Wiki Home](https://github.com/MESW-LES-2627/les-project-group-2/wiki)**
- 🎯 **[Product Vision & Business Model](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Business-Model)** — Problem statement, solution, target audience, and assumptions.
- 📋 **[Epics and User Stories](https://github.com/MESW-LES-2627/les-project-group-2/wiki/Epics-and-User-Stories)** — Comprehensive user stories across all 6 epics.
- 🚀 **[Milestone 1: Vertical Prototype](https://github.com/MESW-LES-2627/les-project-group-2/milestone/1)** — Slice deliverables and acceptance criteria.
- 📦 **[Milestone 2: Minimum Viable Product (MVP)](https://github.com/MESW-LES-2627/les-project-group-2/milestone/2)** — MVP scope and issue backlog.

---

## Getting Started & Contributing

The [Contributing Guide](CONTRIBUTING.md) covers Node.js and Docker prerequisites, environment setup, and the development workflow.

After setting up the environment, start local Supabase with `npm run db:start` and the Next.js server with `npm run dev`. Open [the local app](http://localhost:3000).

Run `npm test` for Vitest with coverage and the Playwright browser suite. The [Iteration 4 testing guide](docs/iterations/4/04-testing.md) lists the individual test commands and the new specs.

---

## Authors

This project is being developed for **Laboratório de Engenharia de Software (LES)** at FEUP by Group 2:

- **Gonçalo Sousa** (202207320)
- **Cássia Chagas** (202600801)
- **Pedro Monteiro** (202307242)
- **Daniel Duarte** (202306000)
