# Sunflower Bouquet

A digital bouquet that sprouts, blooms, and leaves a short dedication. Seven procedural sunflowers are drawn with monospace characters on Canvas, from the Fibonacci seed heads to the kraft paper and ribbon. The opening takes about eight seconds, then the flowers sway gently.

<img src="docs/bouquet.png" width="550" alt="The complete ASCII sunflower bouquet, with seven gold flowers, green foliage, brown paper, and a ribbon." />

## Run locally

Use Node.js 24 LTS and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173/`.

Move your mouse near the flowers to stir them. Tap or click a bloom or the ribbon to release sparkles. Double-tap or double-click the background, or press **R**, to replay. **Space** pauses and resumes. With your system's reduced-motion preference enabled, the site opens directly on a still bouquet.

## Personalize the gift

Edit [`src/config.ts`](src/config.ts) to change the defaults. The bouquet and its dedication are generated in the visitor's browser.

| Setting | Effect |
| --- | --- |
| `message`, `recipient`, `sender` | The dedication and optional names. The default message is “A little sunshine for you.” |
| `sunflowerCount` | Choose 1–12 blooms. Seven gives the original composition. |
| `colors` | Hex colors for petals, seeds, greenery, kraft paper, ribbon, and the background. |
| `seed` | Changes the repeatable petal shapes, shading, and textures. |
| `animationSpeed` | Timing multiplier from 0.2 to 4. The default is 1. |
| `particleDensity` | Multiplier from 0 to 2.5 for floating motes and tap sparkles. |
| `windIntensity` | Multiplier from 0 to 2.5 for stem sway, petal motion, and pointer breeze. |
| `characterDensity` | Grid resolution multiplier from 0.7 to 1.4. |
| `interactions`, `openingAnimation` | Toggle input effects or start with the flowers already in bloom. |

For a one-off dedication, append these query parameters to the published URL. You can use any combination of `to`, `from`, and `message`.

```text
?to=Someone&from=Quentin&message=A%20little%20sunshine%20for%20you
```

The site displays these values as plain text, with up to 45 characters per name and 180 for the message. Use URL encoding for spaces and punctuation. Anyone with the link can read the values.

## Test and build

```sh
npx playwright install chromium webkit
npm run check
npm test
npm run capture
npm run build
npm run preview
```

Playwright runs the timeline, keyboard and touch interactions, reduced motion, viewport sizing, and nested-path production checks in Chromium and WebKit. On a fresh Linux machine, use `npx playwright install --with-deps chromium webkit` to install the browser libraries too.

`npm run capture` saves the opening stages and six viewport previews to `artifacts/` and refreshes the README screenshot. The production build goes to `dist/`. Its assets use relative URLs, so the same output can be hosted at a domain root or a repository subdirectory.

## Publish on GitHub Pages

The [deployment workflow](.github/workflows/deploy.yml) runs on `main` pushes and supports manual dispatch. The build job installs locked dependencies, type-checks, runs the full Chromium suite, and uploads `dist/`. The deploy job publishes the artifact and shows the live URL in the `github-pages` environment.

For the first deployment, push this project to a public repository you own, then select **Settings → Pages → Build and deployment → Source → GitHub Actions**. Run the workflow from the **Actions** tab or use the CLI below. [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

```sh
gh auth login --hostname github.com
gh repo create sunflower-bouquet --public --source=. --remote=origin --push
# Select GitHub Actions as the Pages source in the repository settings.
gh workflow run deploy.yml --ref main
gh run list --workflow deploy.yml --limit 1
```

For an existing repository dedicated to this project, add its remote and push `main` in place of the repository creation command. To publish manually to another static host, run `npm ci` and `npm run build`, then upload the contents of `dist/` with `index.html` at the site's entry path.

## Project layout

```text
src/config.ts    Dedication, palette, density, and motion settings
src/main.ts      Page layout, input events, and render loop
src/engine/     Character grid, glyph atlas, timeline, and particles
src/artwork/    Sunflower geometry, foliage, stems, paper, and ribbon
src/utilities/  Geometry helpers and repeatable randomness
tests/          Chromium and WebKit behavior and production tests
scripts/        Reproducible browser screenshots
public/         Terminal favicon and GitHub Pages marker
.github/        GitHub Pages workflow
```

The renderer rasterizes ASCII characters with Canvas text APIs and reuses the resulting glyphs through an in-memory atlas. Plant shapes are sampled into reusable character stamps, while the stems follow their moving flower heads. When the browser consistently misses its frame budget, the renderer reduces character density and backing resolution.
