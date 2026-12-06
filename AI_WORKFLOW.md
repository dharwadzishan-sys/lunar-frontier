# AI workflow

Abbas, Vishwas, Sutej and Abdulla own approvals and merges. Use Antigravity as the implementation workspace, ChatGPT for product and code review, and Gemini as a second reviewer. Give all three the same PRD and task ID. Keep edits in one workspace and avoid simultaneous edits to shared files. Use plain task prompts so the process does not depend on any product-specific integration.

## Copy-ready prompts

**Antigravity · implementation**  
Read AGENTS.md, PRD.md and TASKS.md. Work on P2-01 only. Add the Maven/Spring Boot skeleton, serve the existing static frontend and configure MySQL with environment-based credentials. Preserve the existing UI. Run the app, show the resulting commands and evidence, and update the task status. Stop after this task for review.

**ChatGPT · contract review**  
Review P2-02 and P2-03 against PRD.md. Check formula parity, score rounding, stable ties, validation, snapshot persistence, duplicate saves and API error codes. Provide findings by severity, with file references and a reproduction step for each. Do not edit the code during review.

**Gemini · visual and demo QA**  
Review screenshots at 1440 px and 390 px. Use the PRD and task board to identify layout, legibility, navigation and demo-flow issues. Verify what can be seen and mark anything requiring a manual check. Return the top three fixes with acceptance steps.

## Source layout

Lunar Frontier lives in `frontend/`. Maven packages the built assets from `frontend/dist/`. Java and SQL resources live under `src/main/`.

Use the conventional Maven source layout. The service may use JdbcTemplate with validated records and parameterized statements. Keep seed inserts idempotent in schema.sql, and configure SQL initialization for the dedicated demo database. Adjust the count if a correctness or maintenance issue requires a split.
