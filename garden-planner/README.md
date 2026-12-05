# Groundwork: garden planner

Recommends vegetables, flowers and landscape plants for a spot in your yard, based on your location, hardiness zone and photos, and draws what it could look like once established. It also answers gardening questions, including diagnosing a plant from a photo.

Static site: no build step. GitHub Pages serves this folder as is.

## How it works
- **Location:** browser location or a ZIP code. Zone from phzmapi.org (USDA 2023 map). Frost dates from 30 years of Open-Meteo weather history (1991–2020). Place names from BigDataCloud. All free and keyless.
- **AI:** Claude (`claude-opus-5-5`) through the official Anthropic SDK (`vendor/anthropic-sdk.js`, bundled from `@anthropic-ai/sdk` 1.17.0), called straight from the browser.
- **API key:** entered in Settings and stored only in that browser's localStorage. It is never in this repo. Without a key the site does nothing.
- **Pictures:** `js/scene.js` draws three views from a scene description Claude reads from the photos: an illustration of the space, the plants drawn on the gardener's own photo, and a top-down layout. Each view can show the four seasons, and Year 1 or established size.
- **Saved data:** plans, conversations and location are kept in the browser's localStorage.

## Files
- `index.html`, `css/style.css`: page and styles
- `js/app.js`: screens and state
- `js/ai.js`: prompts, response schemas, Claude calls
- `js/zone.js`: zone, frost dates, place lookup
- `js/scene.js`: drawing
- `js/photos.js`: photo resizing
- `mockup/`: the original design mockup
