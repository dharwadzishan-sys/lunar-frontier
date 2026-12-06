# Lunar Mission Control
Lunar Landing Site Selection and Risk Analysis System  
5th Semester CSE Mini Project · Abbas, Vishwas, Sutej and Abdulla

## Start the app on Windows

You’ll need Node.js 22.12 or later, Java 17 or a compatible newer JDK, Maven 3.6.3 or later, and MySQL 8. Open PowerShell in the project folder, where `pom.xml` is located.

### 1. Build the frontend

Run `npm.cmd ci` on the first setup and whenever the lockfile changes. Run `npm.cmd run build` again after editing the React code.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run build
Set-Location ..
```

### 2. Prepare the database

Start the MySQL server. In MySQL Workbench or another MySQL client, connect with an administrative account and run the following once. Keep using the same database on later launches so saved analyses remain available.

```sql
CREATE DATABASE IF NOT EXISTS lunar_mission CHARACTER SET utf8mb4;
```

### 3. Start Spring Boot

Use a local MySQL account with permission to create tables and read and write records in `lunar_mission`. Run these commands from the project root in the same PowerShell session. Enter your MySQL username and password when prompted.

```powershell
$env:LUNAR_DB_URL = 'jdbc:mysql://localhost:3306/lunar_mission'
$env:LUNAR_DB_USER = Read-Host 'MySQL user'
$dbPassword = Read-Host 'MySQL password' -AsSecureString
$env:LUNAR_DB_PASSWORD = [System.Net.NetworkCredential]::new('', $dbPassword).Password
mvn clean spring-boot:run
```

Wait for `Started LunarApplication` in the terminal, then open [Lunar Frontier](http://127.0.0.1:8080). Keep MySQL and the Spring Boot terminal running while using the app. Spring Boot serves the React build and creates the tables and four candidate sites as needed. Press Ctrl+C in the Spring Boot terminal to stop the app.

### Troubleshooting

| Symptom | What to check |
|---|---|
| Browser shows `ERR_CONNECTION_REFUSED` | Check the Spring Boot terminal for a startup error. Refresh after the app reports that it started. |
| Spring Boot reports a database connection error | Confirm MySQL is running and the host, port, database, username, and password match your local setup. Keep credentials in the terminal environment. |
| The app opens with an old layout or missing frontend files | Rebuild from `frontend/`, then restart Spring Boot with `mvn clean spring-boot:run` from the root. |
| Dashboard reports that a ranking failed | Check the Spring Boot terminal and MySQL connection, then choose **Retry rankings**. |

For frontend development, run `npm.cmd run dev` from `frontend/` in a second terminal while Java runs on port 8080. Open the URL Vite prints. Vite forwards API requests to Spring Boot.

## Use Supabase instead of local MySQL

1. In your Supabase project, open **SQL Editor** and run the contents of [schema-supabase.sql](src/main/resources/schema-supabase.sql). It creates the `lunar` schema, the four project tables, and the four practice sites. Running it again preserves saved rows. Keep the `lunar` schema out of the Data API's exposed schemas.
2. In Supabase, open **Connect**, select **Session pooler**, and view the **JDBC** details. Copy the host, port, and username exactly. Use the database password for the selected database role. The project owner connection shown in the dashboard works for the first local check.
3. Build the frontend as described above. Then, from the project root in PowerShell, set the connection details and launch Java with the `supabase` profile:

```powershell
$env:SPRING_PROFILES_ACTIVE = 'supabase'
$env:LUNAR_DB_URL = 'jdbc:postgresql://YOUR-POOLER-HOST:5432/postgres?sslmode=require'
$env:LUNAR_DB_USER = Read-Host 'Supabase pooler username'
$dbPassword = Read-Host 'Supabase database password' -AsSecureString
$env:LUNAR_DB_PASSWORD = [System.Net.NetworkCredential]::new('', $dbPassword).Password
mvn spring-boot:run
```

4. Open the dashboard and save one practice analysis and one Mission Planner assessment. Copy both run IDs, restart Java with the same settings, and reopen them. If another app is already on port 8080, set `$env:SERVER_PORT = '8082'` before launching and open that port.

For deployment, use these same environment variables on the Java host. Keep the database password out of Vercel, frontend builds, source files, and chat. Remove `SPRING_PROFILES_ACTIVE` from the current shell and restore the MySQL connection values to switch back. Supabase starts with fresh seeded candidates. Existing MySQL saved runs stay in MySQL until explicitly migrated.

## What each screen does


| Screen | What you can do |
|---|---|
| **Overview** | See the candidate count, highest score, high-risk count, candidate cards, and the current recommendation. |
| **Mission Explorer** | Select a marker or use the **Candidate site** dropdown to inspect a site. Use **Zoom in**, **Zoom out**, and **Reset map**. Drag the map when zoomed in and toggle imagery, grid, candidate markers, or risk halos under **Map layers**. |
| **Landing Sites** | Search the four candidates, filter by risk, and review raw measurements, scores, and risk bands. Select a site to open it in the Explorer. |
| **Risk Analysis** | Choose a site and inspect crater risk, slope risk, sunlight, and roughness. See the weight and contribution of each factor and how they add up to the suitability score. |
| **Site Comparison** | Select two or more candidates to compare measurements and charts under the active profile. |
| **Recommendations** | See the top-ranked site, its lead over the next candidate, and the strongest and weakest conditions behind the result. |
| **Mission History** | Save the current ranking, open a run saved this session, or retrieve a previously saved ranking by run ID. |
| **Settings** | Switch between **Balanced** and **Power priority** and view the factor weights. The **Mission priority** control also appears above the main view. |

Use **Ctrl+K** to search for a workspace or landing site. Imagery provides terrain context. Site positions, measurements, and suitability scores are for the academic simulation.

## Walkthroughs

### Plan a mission with lunar orbiter data

1. Choose **Plan a lunar mission** on Overview. Select a solar-powered or balanced example to load classroom defaults.
2. Set the square footprint size, slope limit, minimum share of terrain within that limit, and the preference among qualifying areas.
3. Choose **Find landing sites**. Watch the fly-in or select **Skip fly-in**. Use the terrain, slope, and illumination layers to inspect the suggested areas.
4. Compare two areas, select one that meets the terrain requirement, and save the assessment. Use the run ID in **Planner history** to reopen it.

The planner evaluates nine grid footprints in a 7.5 km square Shackleton rim study crop. It uses the 5 m [LOLA Site04 elevation and slope products](https://pgda.gsfc.nasa.gov/products/78) and 100 m [LROC archive-period illumination product](https://data.lroc.im-ldi.com/lroc/view_rdr/WAC_POLE_ILL_TWI_SOUTH). The terrain view uses downsampled elevations with exaggerated relief. The globe texture is from the [NASA Scientific Visualization Studio CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/). Candidate grid coordinates are in meters in the lunar south polar stereographic grid. Illumination is an average of the archive product over the footprint, with the original 100 m grid sampled by the terrain cells. Communications and small obstacles are outside the checks. The existing four-site simulation remains available from Overview.

The processed data is included in the repository. To regenerate it, download the Site04 slope and elevation GeoTIFFs and the original WAC illumination PDS IMG from the sources above, name them `slope.tif`, `surface.tif`, and `light.img`, then run `python scripts/prepare-shackleton.py <downloads-directory>` with NumPy and Pillow installed.

### Inspect and compare landing sites

1. Open **Overview** with **Balanced** selected. Site A should lead with **91/100**.
2. Open **Mission Explorer**, select **Site B**, and inspect its crater risk of **75/100** and slope risk of **45/100**. Choose **View risk analysis** for the factor-by-factor breakdown.
3. Switch **Mission priority** to **Power priority**. Open **Recommendations** and confirm that **Site D** leads with **92/100**. This profile gives sunlight **60%** of the weight.
4. Open **Site Comparison** and select **Site A** and **Site D** to see the factor trade-offs side by side.

### Save and reopen an analysis

1. Leave the desired profile selected and open **Mission History**.
2. Choose **Save Balanced analysis** or **Save Power priority analysis**. Copy the run ID shown under **Saved this session**.
3. Restart Spring Boot using the same MySQL database. Open **Mission History**, paste the ID under **Retrieve a saved run**, and select **Retrieve analysis**.
4. Confirm the saved profile, model version, and ordered scores. The saved result reflects the profile used when you saved it.

## Storage and database connections

Use the same dedicated `lunar_mission` database across launches to retain saved analyses. MySQL stores each full ranking snapshot. During a browser session, Mission History keeps only the run ID, date, and profile for each entry and loads the full snapshot when requested.

The local JDBC pool keeps one idle connection when possible, allows up to four connections by default, and waits up to five seconds for a connection. Set `LUNAR_DB_POOL_MAX` before startup if your MySQL environment needs a different connection limit.

`frontend/node_modules/`, `frontend/dist/`, and `target/` are generated. To reclaim disk space after stopping the app, these can be removed and rebuilt with the install and build commands above. Keep `frontend/package-lock.json` for reproducible installs.

To package the app, use `mvn clean package` and run `java -jar target/mission-control-1.0.0.jar` from the same terminal with the connection values present.

The scoring and API contract are documented in the [PRD](PRD.md). Verification and handoff details are in the [task board](TASKS.md) and [AI workflow](AI_WORKFLOW.md).
