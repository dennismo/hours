// Each timeline is a selection of photo IDs. Timings always come from photos.js.
// Blank lines separate horizontal and vertical photographs for editing.
const TIMELINES = {
  moments: `
    first-glow mount-fuji balloon-flight lake-louise
    one-red-leaf turquoise blue-current green-wake
    ochre-walls dune-trail red-lanterns floating-gate
    geisel-library old-port ocean-beach low-tide
    harbor-lights tokyo-tower

    above-the-pyramid mist-on-the-tracks autumn-eaves peyto-lake
    terracotta forest-mist long-shadow drift
    citrus reef-blues the-crossing suspended
    pool-of-light reading-room sunlit-pines glass-harbor
    night-pagoda ember-sky
  `,
  city: `
    first-glow vermilion glass-passage the-shard
    glass-house colonnade last-rays the-loop
    last-light city-glow twin-skylights geisel-library
    chicago-river city-walls harbor-lights

    london-eye porthole mist-on-the-tracks the-lift
    terracotta long-passage space-needle after-rain
    rose-window window-light the-crossing reading-room
    canal-at-first-light night-pagoda
  `,
  nature: `
    mount-fuji lake-louise salt-basin rainier
    green-ridges red-cliffs crater-lake valley-rain
    winter-woods frozen-shore ochre-walls dune-trail
    snowline in-the-pines desert-twilight lone-tree
    alpine-light

    open-country still-forest stone-arch peyto-lake
    forest-mist half-dome rim-drive distant-ridges
    snoqualmie-falls sunlit-pines gilded-pond rose-clouds
  `,
  tides: `
    blue-hour inland-sea blue-current green-wake
    lava-and-surf lake-reeds ferry-wake tidal-grass
    ocean-beach chicago-river half-sun low-tide

    deep-blue still-forest golden-kelp drift
    lakeside reef-blues old-pier snoqualmie-falls
    glacial-water inlet point-reyes moonrise
  `,
  subjects: `
    ignition balloon-flight golden-maples one-red-leaf
    frog-choir little-house blue-current rain-rings
    the-workshop autumn-in-motion red-lanterns floating-gate
    half-sun

    above-the-pyramid porthole wet-blossoms autumn-eaves
    golden-kelp long-shadow drift rose-window
    citrus upside-down suspended island-palms
    under-the-eaves
  `,
  seasons: `
    garden-pond white-river green-ridges turquoise
    crater-lake lava-and-surf lake-reeds stone-steps
    snowline winter-lights

    wet-blossoms stone-arch half-dome reef-blues
    upside-down maple-rapids glacial-water fog-line
    meltwater
  `,
  rain: `
    blue-hour rainier the-shard rain-rings
    valley-rain frozen-shore storm-front in-the-pines
    cloud-break bay-bridge

    mist-on-the-tracks forest-mist after-rain lakeside
    snoqualmie-falls suspended fog-line desert-storm
    canal-at-first-light
  `,
};
