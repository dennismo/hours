# Hours

Wallpapers by Dennis Mo, set across one day by the light in them. The page shows the photo for the visitor's current time and takes its colors from it.

Plain HTML, CSS and JavaScript. There is nothing to build or install.

## Run it

Open `index.html`, or serve the folder:

```
python3 -m http.server
```

To put it online, upload the folder as it is. Every path is relative, so it works at the root of a domain or in a subfolder.

## Change a time or a color

Everything about the photos is in `photos.js`, one line each. Change `at` to move a photo to another time of day, and `bg` and `ink` to change the page and text colors. The order of the lines doesn't matter.

## Add a photo

1. Save two WebP copies under the same name: `photos/small/` at 480 px tall, and `photos/large/` at 2200 px wide (1400 px for phone photos).
2. Add a line for it in `photos.js`.
3. Put the full-size JPEG with the others (see below).

The counts on the page update by themselves.

## Downloads

The full-size JPEGs come to 511 MB, so they are not in this folder. The Download button opens them from `www.dennis-mo.com/wallpapers/downloads/`. Keep that folder online, or the button stops working.

To host them here instead, copy that `downloads` folder into this one and change one line at the top of `photos.js`:

```js
const DOWNLOADS = 'downloads/dennis-mo-';
```

The button then saves the file directly instead of opening it in a new tab.

## Addresses

- `/` follows the visitor's clock
- `/#floating-gate` holds one photo, for sharing
- `/#day` shows all of them, midnight to midnight

The typeface is Ysabeau, under the SIL Open Font License (`fonts/OFL.txt`).
