# Hours

[Open Hours](https://dennismo.github.io/hours/) · [See the whole day](https://dennismo.github.io/hours/#day)

Wallpapers by Dennis Mo, set across one day by the light in them. The page shows the photo for the visitor's current time and takes its colors from it.

Plain HTML, CSS and JavaScript. There is nothing to build or install.

Use **Earlier** and **Later**, the arrow keys or a swipe to move between photographs. Drag the time scale to explore the day. **Copy link** shares the current photograph even when the viewer is following your clock.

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

Everything about the photos is in `photos.js`, one line each. Change `at` to move a photo to another time of day, and `bg` and `ink` to change the page and text colors. Set `weather` to `sunny`, `cloudy` or `neutral`. Use a unique start time for each photo. The order of the lines doesn't matter.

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
- `/#day` opens the gallery with an option to see both orientations

The typeface is Ysabeau, under the SIL Open Font License (`fonts/OFL.txt`).
