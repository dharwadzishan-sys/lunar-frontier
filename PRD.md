# Product Requirements Document | Lunar Mission Control

| Field | Value |
|---|---|
| Product | Lunar Landing Site Selection and Risk Analysis System |
| Product owner | Abbas, Vishwas, Sutej and Abdulla |
| Release | MVP for the 5th-semester CSE mini-project |
| Delivery window | Two days for a working demo, with Day 3 reserved for integration fixes and verification |
| Stack | React, TypeScript and Vite, Java with Spring Boot, MySQL |
| Demo scenario | Chandrayaan simulation with four fictional landing sites |

## 1. Problem statement

A landing site can have good sunlight and still score poorly because of steep slopes, craters or rough terrain. In a classroom demo, a static table can show the final order, but it gives the audience little opportunity to inspect the trade-offs or see what happens when mission priorities change.

Lunar Mission Control gives students and evaluators a reproducible way to explore that decision. Users can inspect four simulated sites, see the inputs behind each score, change the mission profile and retrieve a saved analysis for review. The score describes how well a site fits the classroom model. It is not a landing success probability.

## 2. Target audience

The audience was inferred from the project brief and existing task board.

| Audience | Priority | Need | What success looks like |
|---|---|---|---|
| CSE faculty and project evaluators | Primary | Verify the recommendation, scoring logic and backend integration | Can trace a score to its factor values, reproduce a profile change and retrieve a saved run after restart |
| Student project team and presenter | Primary | Run a repeatable local demo and explain the technical flow | Can start the system from the README, present the scenario and save a run in 90 seconds |
| Classmates and demo participants | Secondary | Understand the result without studying the formula first | Can identify the recommended site, inspect another site and understand why the recommendation changes |

## 3. MVP goals and scope

The release demonstrates one complete workflow: open the dashboard, inspect a site, switch mission priorities, save the ranking and retrieve the same result after restart.

| Priority | Feature | Scope |
|---|---|---|
| Must | Mission dashboard | One seeded mission, one schematic, four candidates and one ranked list |
| Must | Site inspection | Synchronized map and list selection, score, risk band and four input values |
| Must | Profile comparison | One profile selector with Balanced and Power priority. Rankings update in place |
| Must | Recommendation | Show the top site, its score and supporting factor values. Provide a control to reveal its details |
| Must | Java scoring and MySQL persistence | Java calculates live rankings. MySQL stores the mission, sites and explicitly saved analyses |
| Must | Recovery and accessibility | Show loading, empty, retry and save feedback. Support keyboard operation and a usable phone layout |
| Later | Saved-run comparison and CSV export | Consider after the MVP passes its release checks |
| Later | Real lunar GIS, 3D, telemetry, user accounts and AI inside the app | Future scope. The MVP uses simulated data and runs locally |

The Lunar Frontier React source lives in `frontend/`. Generated files and deployment outputs are excluded.

## 4. User stories

| ID | As a | I want to | So I can | Requirement |
|---|---|---|---|---|
| US1 | Classmate | Choose a site from the map or ranked list | Inspect its risks and sunlight without losing my place | R1 |
| US2 | Evaluator | See the inputs, score and risk band | Check how the score was derived | R2, R3 |
| US3 | Presenter | Switch from Balanced to Power priority | Demonstrate why improved sunlight can change the winner | R3, R4 |
| US4 | Evaluator | Save a run and retrieve it by ID after restart | Verify that the analysis was persisted | R5 |
| US5 | Keyboard or phone user | Reach and use every primary control | Complete the same workflow on my device | R6 |
| US6 | Presenter | Retry after a failed request | Resume the demo with the intended profile or save action | R6 |

## 5. User flows

### A. Explore and compare

1. Open the dashboard. Balanced is active and the browser requests its ranking.
2. See Site A recommended. Select Site B on the map or in the list. Both views show Site B as selected and the details show its four factors.
3. Switch to Power priority. The list reorders and the recommendation becomes Site D. The inspected site stays selected when it is still present.
4. Choose **View recommended site** to select Site D in both views and bring its details into view.

### B. Save and verify an analysis

1. Choose a profile and wait for its current ranking to load.
2. Choose **Save analysis**. While the request is pending, disable duplicate submissions.
3. On success, show the run ID and a link to the saved result. For MVP, the link can open the read endpoint directly. A separate history screen is unnecessary.
4. Restart the app and open the saved link. Verify that the profile and ranked snapshot match the original result.

### C. Recover from an empty response or failed request

1. During a fetch, show a loading message and disable saving until the current profile is ready.
2. If no sites are returned, show an empty-state message without a recommendation. If the fetch fails, show **Retry** and retain the requested profile.
3. On save failure, keep the loaded ranking visible and show a retry action. If the outcome of the first save is unknown, reuse the same idempotency key for that attempt.

## 6. Functional requirements and acceptance criteria

| ID | Requirement | Acceptance criteria |
|---|---|---|
| R1 | Render the mission, schematic, ranked list and selected-site details | With the seed dataset loaded, show four markers and four rows. Activating Site B from either view selects it in both views and displays its details. Initial selection is the best site for the initial profile |
| R2 | Calculate and display a consistent score and risk band | Balanced produces A 91, B 55, C 76, D 85 in ranking order A, D, C, B. A and D are SAFE, C is MODERATE, B is HIGH RISK. Equal displayed scores sort by site code |
| R3 | Recommend and explain the first ranked site | For each profile, the recommendation matches the first row and shows the score and supporting factor values. The recommendation control selects that site and reveals its details. Empty results clear the recommendation |
| R4 | Let users switch mission profiles | Balanced recommends A and Power priority recommends D. A quick switch back to Balanced leaves the Balanced ranking visible even if a previous Power request finishes later. A failed request can be retried with the same profile |
| R5 | Persist explicit analysis snapshots | Save returns a run ID. GET by ID yields the same profile, model version and ordered scores after app restart. Repeat submission with the same profile and key returns the existing run. Reusing a key with a different profile returns 409. Unknown run returns 404. Unsupported profile returns 400 |
| R6 | Communicate state and support accessible interaction | At 390 px and 1440 px, all primary actions are visible or reachable without horizontal page scrolling. Tab, Enter and Space work with the appropriate native controls, and focus is visible. Risk labels are readable without relying on color. Loading, empty results, fetch errors and save errors can each be demonstrated |

## 7. Scoring and data contract

All four factors are integer values from 0 through 100. Higher crater risk, slope risk and roughness are worse. Higher sunlight is better. Preserve the current model and seed values.

| Factor | Contribution input | Balanced weight | Power priority weight |
|---|---|---:|---:|
| Crater risk | 100 minus crater risk | 35% | 15% |
| Slope risk | 100 minus slope risk | 30% | 15% |
| Sunlight | Sunlight | 25% | 60% |
| Roughness | 100 minus roughness | 10% | 10% |

Round the weighted sum to the nearest integer. Sort by displayed score descending, then site code ascending. Thresholds are SAFE at 85–100, MODERATE at 65–84, and HIGH RISK at 0–64. The recommended site is the first ranked row.

| Seed | Crater risk | Slope risk | Sunlight | Roughness | Balanced | Power priority |
|---|---:|---:|---:|---:|---:|---:|
| A · Polar ridge | 8 | 10 | 90 | 7 | 91 | 91 |
| B · Crater rim | 75 | 45 | 95 | 40 | 55 | 75 |
| C · Basin floor | 25 | 15 | 68 | 28 | 76 | 72 |
| D · Sunlit plateau | 20 | 20 | 100 | 20 | 85 | 92 |

## 8. Integration requirements

| Interface | Expected behavior |
|---|---|
| GET /api/sites | Return seeded site codes, names, factors and schematic positions |
| GET /api/rankings?profile=balanced | Return profile, weights, ordered sites, scores and recommended site code. Accept balanced and power |
| POST /api/runs | Receive profile and idempotency key. Recompute in Java and store a timestamped snapshot in a single transaction |
| GET /api/runs/{id} | Return the immutable snapshot for the reported run ID |

Use one mission and three tables named missions, sites and analysis_runs. Store the score model version and enforce idempotency key uniqueness in MySQL. Database initialization must be repeatable. Use environment variables for credentials and serve the frontend and API from the same Spring Boot application. An offline Phase 1 demo can be used if MySQL is unavailable. Persistence acceptance remains open until verified against MySQL.

## 9. UX direction

Use the existing graphite mission-control layout, warm-white lunar schematic and mint selection cue. On desktop, place the map beside the ranked list. On mobile, stack the map, rankings and details. Give the recommendation prominence and label the schematic and scores as simulated. Display factor values beside their names so the audience can judge trade-offs while watching the demo. Preserve the project credit for Abbas, Vishwas, Sutej and Abdulla.

## 10. Development phases

The approved Mission Planner extension adds a separate Shackleton study-area workflow using published LOLA and LROC data. It evaluates square footprints against selectable classroom terrain requirements, orders qualifying areas by the selected preference, and saves the decision with its measured evidence and dataset version. The existing four-site scoring contract remains the practice workflow.

| Phase | Task IDs | Time box | Deliverable and exit gate |
|---|---|---|---|
| 1 · UI/UX | P1-01 through P1-03 | Day 1 | Review the existing interactive prototype at 390 and 1440 px, run a keyboard pass and confirm both profile outcomes. Finish review before starting integration |
| 2 · Backend and integration | P2-01 through P2-04 | Day 2 | Set up Spring Boot and MySQL, seed the dataset, implement Java scoring, wire the UI and complete one save-and-retrieve flow |
| 3 · Verification and demo | P3-01 and P3-02 | Last 90 minutes of Day 2 or Day 3 | Verify API errors, refresh and restart behavior, idempotency and UI recovery. Update local setup instructions and rehearse the demo |

The two-day plan assumes the local Java, Maven and MySQL setup is available at the start of Day 2. Use Day 3 if environment setup or persistence verification takes longer. Keep optional features out of the sprint.

## 11. AI-assisted delivery and ownership

| Tool or owner | Responsibility | Evidence |
|---|---|---|
| Antigravity | Implement one task from TASKS.md at a time using the repository instructions | Focused code changes, run commands and test output |
| ChatGPT | Review scoring parity, API behavior and persistence against R2–R6 | Findings tied to requirements and repeatable checks |
| Gemini | Review phone and desktop screenshots and the presentation walkthrough | Prioritized UX findings and checks that still require manual verification |
| Abbas, Vishwas, Sutej and Abdulla | Approve phase gates, resolve scope decisions and run the full demo | Task board evidence and final local demo |

## 12. Definition of done

- A reviewer can move from the default dashboard to Site B, switch profiles, inspect Site D and save the ranking.
- The seed scores, thresholds, tie ordering and API error handling match the requirements.
- A saved run is retrievable after restart, and repeated submission does not create another run.
- The complete flow works at both target widths and with keyboard controls.
- The README documents local setup, demo steps and the simulation assumptions. TASKS.md records verification evidence and outstanding issues.

