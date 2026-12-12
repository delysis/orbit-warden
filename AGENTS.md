# Working on Orbit Warden

This project is a browser game for children and their families. Begin with the player's requested outcome and pick the smallest change that can be played and checked. A family using an ordinary coding chat may be copying edits by hand. Give them an exact file, a searchable passage, and a visible result.

## Find the right file

| Change | Start here |
| --- | --- |
| A mission briefing, spacecraft name or mission allowance | `src/missions.js` — the `JOBS` list |
| A technology description, kit rating, duration estimate or reason a design fails | `src/engineering.js` — `TECHNOLOGIES`, `HARDWARE`, `evaluateDesign` |
| Mission controls, flight stages, badge persistence and trial history | `src/bay.js`; engineering layout in `src/bay.css` |
| What each cleanup kit looks like | `src/workbench.js` |
| Fictional catalog, Keplerian propagation, fragment cloud, disposal or cascade model | `src/physics.js` |
| Earth, projected tracks, picking or camera interaction | `src/globe.js` |
| Observatory controls, elapsed time, filters and object inspector | `src/app.js`, `src/index.template.html` and `src/main.css` |
| Field guide text, sources or cascade chart | `src/guide.js` and `src/guide.css` |
| Small-screen layout | `src/responsive.css` loads last; check feature-specific styles too |
| Bundled assets or release contents | `build.mjs`, `scripts/package-game.mjs` and `assets/earth-imagery.txt` |

## Preserve the game's contracts

- Make source edits in the files above. `dist/index.html` and the release ZIP are generated outputs. The HTML bundles the game code, fonts and Earth maps. Opening the downloaded HTML from disk must work offline, including with WebGL disabled.
- Keep the existing module boundaries. The same orbital or engineering calculation should drive the verdict, displayed numbers and animation. Keep public imports and stable mission IDs working when moving records. Existing flight badges use those IDs.
- Check units at each boundary. The observatory uses kilometres and simulated seconds. Engineering profiles use `day` and `altitudeKm`; the drag calculation converts to SI internally. Both stop disposal flights at the 120 km entry boundary. The game does not model the journey to the ground.
- Orbits use spherical two-body gravity. The cascade chart is a separate population experiment in one invented orbital band. Hardware ratings, budgets and mission constraints are classroom assumptions. Keep primary-source links with claims about real spacecraft or real technology readiness.
- Preserve the difference between capture and disposal. A tug must lower the captured pair. Hardware that cannot perform a flight gets no entry forecast. A physically possible design that misses the deadline can still show its estimated duration.
- Use compact labels, familiar icons, tooltips and accessible names for controls. Put explanations in mission briefings, test feedback and the field guide. Check touch, keyboard focus and narrow screens for changed controls.

## Add a mission using an existing kit

Copy a mission with a similar job. Give it a new `id` and choose whether it gets hardware before launch (`design`) or receives a service tug in orbit (`service`). Set its mass, altitude, fixture, budget, mass allowance, power allowance and deadline. Use `evaluateDesign(jobId, techId, size)` to find at least one build that works and one that fails for the reason the mission is meant to teach. The mission selector reads `JOBS` automatically. Include the playable solution in the engineering browser test and check any expected counts in the range tests.

## Check the change

From the folder containing `package.json`, run `npm ci` on a fresh checkout, then `npm test` and `npm run build`. Open `dist/index.html` and replay the affected feature. For example, after a mission change, make an unsuitable design, read its reason, revise, deploy and check the flight log. For a catalog change, select an object and verify its orbit and inspector agree.

The `tests/*.test.mjs` files cover physics, engineering and model ranges. The `tests/e2e-engineering.mjs`, `tests/e2e-observatory.mjs` and `tests/e2e-release.mjs` suites exercise the browser. Read the matching tests before changing a rule that they encode. Add a focused regression for a behavior bug. Report which checks actually ran and what remains unverified.

For browser checks, install the local test browser with `npx playwright-core install chromium`, then run `npm run test:browser`. Its pretest runs `npm run release` to build both `dist/index.html` and the matching `dist/Orbit-Warden.zip` for the download test. The [QA workflow](.github/workflows/qa.yml) also runs Windows Edge, Linux Firefox and touch-emulated WebKit. On Windows it also runs `tests/e2e-first-edit.mjs`, which follows the first-edit guide using the actual build shortcut and checks the changed briefing in offline Edge. The project uses Node.js 24 and npm. Use `npm run format:check` to check source formatting.

## Publish a version

For a family build, `npm run release` produces `dist/Orbit-Warden.zip` to copy to another computer. For a public release, the maintainer pushes a new version tag such as `v1.1.0` at the tested commit. After project QA passes, the release workflow attaches the ZIP to the GitHub Release. To serve those same assets on a fork’s site, set **Settings → Pages → Source** to **GitHub Actions** and the repository Actions variable `PUBLISH_PAGES` to `true`. Under **Settings → Environments → github-pages**, allow deployment of tags matching `v*`. Update the README’s play and download links to point to the fork.
