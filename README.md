# claude-projects

Projects built with Claude. Each project lives in its own folder.

| Folder | What it is |
|---|---|
| `crab-report/` | Rob's Crab Report: shore crabbing forecast and spot guide for the Northern California coast. Static site served by GitHub Pages. Forecast data in `crab-report/data/forecast.json` is refreshed twice a day by `.github/workflows/crab-forecast.yml` (run it by hand from the Actions tab). |
| `garden-planner/` | Groundwork: garden planner that recommends plants for your zone and photos, draws how the space could look, and answers gardening questions. Static site; uses Claude with an API key stored only in your browser. |
| `outfit-planner/` | Outfit planner: private closet app that suggests outfits for the day and plans trips with a packing list. Runs as a Claude artifact; clothing data stays with the artifact, not in this repository. |
