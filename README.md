# Hours

[Open Hours](https://dennismo.github.io/hours/) · [See the whole day](https://dennismo.github.io/hours/#day)

Wallpapers by Dennis Mo, arranged across a day. The clock follows the visitor’s local time. Most photographs appear at their local capture time. A few scenes with little indication of daylight fill quieter stretches of the timeline. The information beside each photo still shows when it was taken.

Each dot above the timeline marks a photo in the current selection. The raised dot shows where the visible photo starts. The line shows the time being viewed.

**Play** advances to the next photo, then moves on every five seconds and loops through the selected photos. **Pause** holds the current image. Moving manually or opening the gallery stops playback.

Plain HTML, CSS and JavaScript. There is nothing to build or install.

Use **Earlier** and **Later**, the arrow keys or a swipe to move between photographs. Tap a dot to select its photo or drag the time scale to explore the day. **Copy link** shares the current photograph even when the viewer is following your clock.

## Orientation and weather

The clock starts with horizontal photos on desktop and vertical photos on portrait screens up to 900 pixels wide. The orientation buttons override that choice. The clock, time scale, arrows, swipes and gallery follow the selected filters. Shared links always open the exact photo.

Choose **Cloudy** for overcast, rainy and misty scenes or **Sunny** for clear skies and sunlight. **All weather** includes the night and indoor photos too. The weather labels describe the pictures. The site never requests a visitor's location.

## Run it

Open `index.html`, or serve the folder:

```
python3 -m http.server
```

To put it online, upload the folder as it is. Every path is relative, so it works at the root of a domain or in a subfolder.

## Publishing

GitHub Pages serves the root of the `main` branch. To move the site, update the canonical and social URLs in `index.html`, the links here and both wallpaper links on the home page. The original JPEG paths can stay unchanged.

## Change a time or a color

Everything about the photos is in `photos.js`, one line each. Use `at` for the photographer’s local time in `HH:MM:SS` format. Seconds keep photos taken within the same minute in order. If the camera was set to a different time zone, use the original capture offset and the destination’s time zone on the capture date. Set `approximate: true` when the offset has to be inferred. Change `bg` and `ink` to change the page and text colors. Set `weather` to `sunny`, `cloudy` or `neutral`. An optional `slot` in the same time format sets a different starting point on the timeline. Keep each start time unique. The order of the lines doesn't matter.

## Add a photo

1. Save two WebP copies under the same name: `photos/small/` at 480 px tall, and `photos/large/` at 2200 px wide (1400 px for phone photos).
2. Add a line for it in `photos.js`.
3. Put the full-size JPEG with the others (see below).

The counts on the page update by themselves.

## Downloads

The Download button opens full-resolution JPEGs from `www.dennis-mo.com/wallpapers/downloads/`. Keep that folder online, or the button stops working.

To host them here instead, copy that `downloads` folder into this one and change one line at the top of `photos.js`:

```js
const DOWNLOADS = 'downloads/dennis-mo-';
```

The button then saves the file directly instead of opening it in a new tab.

## Addresses

- `/` follows the visitor's clock
- `/#floating-gate` holds one photo, for sharing
- `/day/` or `/#day` opens the gallery with an option to see both orientations

The typeface is Ysabeau, under the SIL Open Font License (`fonts/OFL.txt`).
