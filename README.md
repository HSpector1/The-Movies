# Project: Studio

Project: Studio is an in-development studio-management simulation and a modern successor to
*The Movies* (2005).

The product north star is deliberately direct:

> "This is *The Movies*."
>
> "Holy shit, this is what *The Movies* should be today."

The Studio Lot is the primary game surface. Players should understand the studio as a
place they operate, build, expand, and read through the world itself, with overlays only
where the decision complexity earns them.

The engine state is authoritative. Presentation reacts to simulation truth; presentation
never owns, creates, or persists simulation truth. Determinism, seeded simulation, and
versioned saves are product constraints, not implementation details.

## Running your studio

On a Mac with the paired Studio release installed, double-click the gold clapperboard **The Movies** on your Desktop. It opens your saved studios and uses the latest locally installed Mac release each time. To restore the icon, run `scripts/macos/install-desktop-launcher.sh` from this checkout. [Desktop installer](scripts/macos/install-desktop-launcher.sh)

For a first playthrough, choose **Play first-film tutorial** on the browser start screen or open **First film guide** on the Mac lot. The guide follows your hires, screenplay, cast and production as you play. When the film is ready, review its release, confirm the booking and advance the week to see the opening. If you leave partway through, resume the same studio to pick up the current step.

Open **Free Agents** to compare prospects and their asking prices. **My Studio** shows your employees, recent development and release terms. During shooting, **Background casting** lets a newcomer earn a first film credit. To grow the lot, open **Build → Buy neighboring land** on Mac or **Expand studio land** in the browser, then choose **Build here** on the purchased parcel. [Player guide with screenshots](docs/design/STAFF-ROSTER.md) · [Full expansion plan and release status](docs/design/OWNER-ROLLOUT.md)

## Quickstart

Install dependencies:

```bash
npm ci
```

Run the browser development client (Three.js reference/debug surface):

```bash
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173/`.

On the Unity production-convergence campaign line, the native owner launch is:

```bash
npm run play
```

It emits and audits the production studio package (`dist/studio`), then
supervises the emitted TypeScript engine together with the sibling Unity
production client. See `START-HERE.md` for the exact preconditions.

Run the test suite:

```bash
npm test
```

Run typecheck:

```bash
npm run typecheck
```

Additional scripts:

```bash
npm run test:core
npm run test:ui
npm run build
npm run preview
```

## Major Docs

The [owner expansion plan](docs/design/OWNER-ROLLOUT.md) tracks the playable features, acceptance checks and remaining work. The [handoff](HANDOFF.md) identifies the paired engine and Mac builds.

- [PROJECT-STUDIO-SUCCESS-BLUEPRINT.md](PROJECT-STUDIO-SUCCESS-BLUEPRINT.md) - destination, product bar, permanent development laws, and long-term successor standard.
- [THE-MOVIES-PARITY-MASTER-PLAN.md](THE-MOVIES-PARITY-MASTER-PLAN.md) - sequencing, parity gaps, campaign framing, and test gates.
- [CLAUDE.md](CLAUDE.md) - standing agent and engineering instructions, including historical notes and current authority warnings.
- [START-HERE.md](START-HERE.md) - local launch notes and project orientation.

For original-derived mechanics, contributors must consult the canonical Mechanics Bible
maintained with the project research corpus before changing behavior. It defines the
historical floor referenced by the Blueprint.

## Current Development Rule

Contributors must:

- branch from the explicitly assigned authority;
- never directly push to `main`;
- never work on the active shared implementation branch unless assigned;
- use their own branch or worktree;
- submit work for review;
- preserve deterministic simulation;
- read the Mechanics Bible before changing original-derived mechanics.

Do not use a broad planning document as permission to implement a feature. Current scope
comes from the active charter, current Owner rulings, and the branch authority assigned
for the work.

## Engineering Boundaries

- Keep simulation logic in the engine. UI and rendering are presentation layers.
- Use seeded deterministic paths only; do not introduce unseeded randomness.
- Prefer existing Project: Studio systems before adding parallel machinery.
- Preserve save compatibility and migration discipline when touching persisted state.
- Keep documentation changes separate from code changes unless the assigned task says
  otherwise.
