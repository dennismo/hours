# Hours

[Follow your clock](https://dennismo.github.io/hours/) · [Try 6:42 pm](https://dennismo.github.io/hours/#moments/18:42) · [See the whole day](https://dennismo.github.io/hours/day/)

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

GitHub Pages serves the root of the `main` branch. To move the site, update the canonical and social URLs in `index.html`, the links here and both wallpaper links on the home page. The original JPEG paths can stay unchanged.

## Edit the collection

Each line of `photos.js` describes one photograph. The `at` field is the local capture time at the place pictured in `HH:MM:SS`. Derive it from the recorded capture offset and the destination’s time zone on the date of capture. Use `approximate: true` for an inferred offset. These photos are labeled “taken around”. The page and type colors come from `bg` and `ink`.

Each timeline in `timelines.js` lists the photo IDs it includes. Each ID can appear in several timelines. The site sorts each orientation by the same capture times, down to the second. The final photo carries across midnight until the next morning’s first photo. Keep times unique within an orientation.

## Add a photo

1. Save two WebP copies under the same name: `photos/small/` at 480 px tall, and `photos/large/` at 2200 px wide (1400 px for phone photos).
2. Add a line for it in `photos.js` and include its ID in at least one selection in `timelines.js`.
3. Put the full-size JPEG with the others (see below).

The counts on the page update by themselves.

## Downloads

The **download** button opens full-resolution JPEGs from `www.dennis-mo.com/wallpapers/downloads/`. Keep that folder online, or the button stops working.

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
