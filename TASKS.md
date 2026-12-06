# Task board

Owner and reviewer · Abbas, Vishwas, Sutej and Abdulla. Track tasks here and reference each task ID in commits. Move tasks through Ready → Doing → Review → Done. Keep one active implementation task. Attach a test result or screenshot before moving a task to Done. Put blockers and the next action on the same row.

| ID | Phase | Task | Status | Depends on |
|---|---|---|---|---|
| P1-01 | Day 1 | Define product flow, layout and data contract | Done | — |
| P1-02 | Day 1 | Build responsive map, rankings, factor panel and profile controls | Implemented | P1-01 |
| P1-03 | Day 1 | Review at 390 and 1440 px, keyboard pass, verify both profiles | Review | P1-02 |
| P2-01 | Day 2 AM | Add Maven/Spring Boot and configure local MySQL. Serve static assets | Implemented, verification open | P1-03 |
| P2-02 | Day 2 AM | Create schema, seed one mission and four sites, implement Java scoring | Implemented, verification open | P2-01 |
| P2-03 | Day 2 PM | Implement rankings and save/read API with DB transactions | Implemented, verification open | P2-02 |
| P2-04 | Day 2 PM | Connect frontend and add loading, empty, retry and save feedback | Implemented, verification open | P2-03 |
| P3-01 | Day 3 AM | Check formula, endpoints, restart persistence, mobile and keyboard | Ready | P2-04 |
| P3-02 | Day 3 AM | Update setup guide, rehearse demo and record known limitations | Ready | P3-01 |

## Release checks
- Fresh MySQL database initializes with four sites without duplicates on restart.
- A/B/C/D score 91/55/76/85 on Balanced and D wins Power priority.
- Invalid profile gives 400, unknown run gives 404, ties are deterministic.
- Double-clicking save produces one run. The saved snapshot survives app restart.
- UI recovers from a failed load and preserves the selected profile on retry.
- Run the demo at desktop and phone widths using only keyboard input where applicable.

## Two-day option
Complete and review Phase 1 on Day 1. On Day 2, reserve the last 90 minutes for essential end-to-end checks and the demo. Skip CSV, screenshots for submission and extra profiles. Use Day 3 if MySQL setup or persistence validation needs more time.

## PRD review evidence
- P1-01 documentation verified. Required PRD sections are present and all eight documented seed scores match app.js. Phase review and backend acceptance remain open.

## Project audit evidence · 2026-12-05

- P1-03 stays in Review. Removed placeholder navigation, added all four factor values to the recommendation, and fixed hidden controls being overridden by button styles. `node --check app.js` and a Node simulation smoke check passed for both profiles, SQL seed parity, retained selection, and the recommendation action. Browser layout at 390 and 1440 px and the keyboard walkthrough remain open because the headless browser did not return results.
- P2 verification remains open. `mvn -o compile` passed and copied the four static resources. `mvn -o test` stopped at missing cached Surefire dependencies, and the project has no test sources. No MySQL connection was available on the default local port during the audit. Verify the Spring Boot startup, API responses, duplicate saves and restart persistence against a dedicated MySQL database.

## Interactive dashboard review · 2026-12-05

- P1-03 remains in Review. Added a live site summary under the map, focused detail navigation, a recommendation margin, factor meters, and compact mobile markers. `node --check app.js` and a Node smoke check passed for selection, details focus, both profiles, sunlight values, zoom/reset, and empty results. The in-app browser blocked the local file URL, so visual checks at 390 and 1440 px and the keyboard walkthrough remain open.

## Lunar Frontier integration · 2026-12-06

- P2-04 implementation updated for the approved React frontend. The dashboard reads server rankings and uses the existing save/run lookup endpoints. `npm.cmd run build`, the API adapter check with simulated Java responses, and `mvn -o clean compile` passed. Maven copied 47 static resources. Live verification remains open because the in-app browser timed out on the local preview and MySQL did not respond on port 3306.

- Startup follow-up. Removed the four legacy frontend files from the project root and updated the setup guide. Spring Boot started on port 8080 using a fresh isolated MySQL database. Live HTTP checks returned the React page and its JavaScript, verified both profile winners, and confirmed that retrying a save returned the same ID and that the stored run could be retrieved. Restart and browser interaction checks remain open.

- Legacy cleanup. Recycled both ZIP backups containing the previous frontend. Verified the project root contains neither archive nor the previous HTML, CSS, JavaScript, or terrain image. Spring Boot's packaged static directory contains the Lunar Frontier build.

- Resource cleanup and database restart check. Recycled the unused Node `backend/` directory. Mission History now stores run summaries in browser memory and reads full snapshots from MySQL. Configured a default four-connection JDBC limit and a five-second acquisition timeout. The React production build passed. Against an isolated MySQL instance, two Spring Boot launches left exactly four seeded sites, a repeated save returned the same ID, and the complete saved snapshot matched after restart. Browser layout, keyboard, and recovery checks remain open.

- P3-02 guide prepared in `README.md`. Cross-checked startup configuration, the eight screen names, controls, and walkthrough values against the source and verified database results. A fresh-machine setup and full browser rehearsal remain open.

- P1-03 example missions. Overview now offers a Balanced landing survey and a Solar-powered surface mission. Each opens Recommendations using its existing Java profile. `npm.cmd run build` passed. Browser walkthrough remains open.

## Mission Planner extension

- Vercel preparation. Added a frontend rewrite for API requests to the live Render backend. Vercel import and deployed request verification remain open.

- Render preparation. Added a Java-only multi-stage Dockerfile that binds to the Render port, plus a Docker context restricted to Java source and Maven configuration. Render deploy and container verification remain open.

- Supabase setup. Added the PostgreSQL JDBC driver, a `supabase` Spring profile, and a repeatable SQL Editor script for the private `lunar` schema. Verified with local PostgreSQL 17 that the schema can run twice, both practice rankings and planner search work, duplicate saves return the original ID, conflicting keys return 409, and both kinds of saved snapshot survive a Java restart. Applying the SQL script to the user's Supabase project and checking hosted connectivity remain open.

- Map UI follow-up. Generated a shaded overhead view from the archived LOLA elevation crop, retained a tilted relief option, and improved map controls and candidate labels. Explorer now highlights the imagery and offers quick site selection. The production build and Maven resource copy passed. In-app browser checks verified Explorer selection synced with the inspector, the link to Mission Planner worked, and the solar search displayed the updated terrain with Area 8 still first.

- Implemented the mission-first flow with two presets, a skippable Moon fly-in, 3D terrain, footprint filtering, comparison, and saved assessment lookup. The original theme and practice simulation remain available. Bundled nine Shackleton footprints derived from NASA LOLA and LROC data, with a reproducible preparation script and source notes in `README.md`.
- `npm.cmd run build` and `mvn -o compile` passed. Live Spring Boot and isolated MySQL checks verified that a stricter terrain rule changed which areas qualified, retrying a save returned the same ID, retrieval preserved the selection and dataset version, and the practice ranking still worked. The in-app browser verified keyboard activation of the search, fly-in completion, visible comparisons, save, and reopen. Supabase deployment and a full breakpoint review remain open.
