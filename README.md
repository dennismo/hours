# Hours

[Follow your clock](https://www.dennis-mo.com/hours/) · [Try 6:42 pm](https://www.dennis-mo.com/hours/#moments/18:42) · [See the whole day](https://www.dennis-mo.com/hours/day/)

Photographs by Dennis Mo. Switch timelines to see the same instant through a different set of photographs. **moments** opens with Dennis’s selection of 18 horizontal and 18 vertical photos. The other timelines are **city**, **nature**, **tides**, **subjects**, **seasons** and **rain**. The seasons timeline moves from spring greens and flowers to summer, autumn leaves and winter ice using visual cues.

## Explore

- Open the stack of photos to compare the seven views. Each strip shows one day of page colors. The vertical line marks the same time on every strip.
- **↑** and **↓** change timelines. **←** and **→** step between photos. With the menu open, use **↑** and **↓** to focus a choice, **Enter** to select it or **Escape** to close.
- Hover over the scale to preview a photo without changing the time. Tap a dot to select it, or drag to choose a time. On touch screens, tap the same spot again to cycle through tightly grouped dots. **back to now** follows your local clock again.
- Click or tap the photo for a larger, uncropped view. Click again or press **Escape** to return. You can swipe left or right and use the arrow keys in either view.
- In the gallery, hover over a tile to reveal its title. Open a photo and use your browser’s Back button to return to its tile.
- **play** advances immediately and then every five seconds. Switching timelines keeps the same time and the same countdown. Playback waits while the tab is hidden. **pause** holds the current photo.
- Horizontal is the default on desktop. Portrait screens up to 900 pixels wide start with vertical photos. Orientation stays independent of the timeline. The gallery can also show both orientations together.
- **copy link** saves the selected timeline, time and orientation. Older photo links still open their original photos, even when they move to another timeline.

## Run it

Open `index.html`, or serve the folder:

```
python3 -m http.server
```

To put it online, upload the folder as it is. Every path is relative, so it works at the root of a domain or in a subfolder.

## Publishing

The main address is [www.dennis-mo.com/hours/](https://www.dennis-mo.com/hours/). Netlify serves the static files in the `hours/` directory of `dennismo/dennismo.github.io`. [GitHub Pages](https://dennismo.github.io/hours/) also serves this repository so existing links keep working. Both sites copy links to the main address.

After testing and committing a release here, run these commands from this repository, with the personal site checked out beside it as `../homepage`.

```sh
mkdir -p ../homepage/hours
git archive HEAD index.html hours.css hours.js photos.js timelines.js favicon.svg day fonts photos | tar -x -C ../homepage/hours
git -C ../homepage status --short
```

Review and remove any retired assets separately. Publish the personal site's `master` branch and this repository's `main` branch. Verify the main address and the gallery, including a direct download. The personal site's `_headers` file caches web photos and fonts. Give a replacement image a fresh filename if it needs to appear immediately.

## First photograph

The HTML requests the matching thumbnail as soon as it knows the local time, theme and orientation. A tiny embedded WebP of the same photograph fills the frame while that request is in progress. The viewer reuses the thumbnail and replaces it with the large copy when it is ready.

After changing photos, times, colors or timeline selections, regenerate the embedded data **before publishing**. This editing step uses Node.js and Sharp. The live page and local viewer still run without dependencies.

```sh
npm install --no-save --no-package-lock sharp@0.35.6
node tools/previews.cjs
node tools/previews.cjs --check
```

Commit the updated `index.html` together with the changed files. Bump the corresponding query version in the HTML when changing a script or stylesheet. Only the web files listed above need to go into the personal site.

## Edit the collection

Each line of `photos.js` describes one photograph. The `at` field is the local capture time at the place pictured in `HH:MM:SS`. Derive it from the recorded capture offset and the destination’s time zone on the date of capture. Use `approximate: true` for an inferred offset. These photos are labeled “taken around”. The page and type colors come from `bg` and `ink`.

Each timeline in `timelines.js` lists the photo IDs it includes. Each ID can appear in several timelines. The site sorts each orientation by the same capture times, down to the second. The final photo carries across midnight until the next morning’s first photo. Keep times unique within an orientation.

## Add a photo

1. Save two WebP copies under the same name: `photos/small/` at 480 px tall, and `photos/large/` at 2200 px wide (1400 px for phone photos).
2. Add a line for it in `photos.js` and include its ID in at least one selection in `timelines.js`.
3. Put the full-size JPEG with the others (see below).

The counts on the page update by themselves.

## Downloads

The **download** button saves original JPEGs directly on www.dennis-mo.com. From other hosts or a local copy, it opens the file in a new tab. Keep `www.dennis-mo.com/wallpapers/downloads/` online.

To host them here instead, copy that `downloads` folder into this one and change one line at the top of `photos.js`:

```js
const DOWNLOADS = 'downloads/dennis-mo-';
```

The button then saves the file directly instead of opening it in a new tab.

## Addresses

- `/` follows the viewer’s clock in moments
- `/#city/18:42:17/vertical` holds the selected second in City
- `/#rain/now` follows the viewer’s clock in Rain
- `/#nature/day` opens the Nature gallery
- `/#floating-gate` opens a single photograph
- `/day/` and `/#day` open the moments gallery

The typeface is Ysabeau, under the SIL Open Font License (`fonts/OFL.txt`).
