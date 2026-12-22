/**
 * Published climbing times to reach each checkpoint, in hours, from the one before.
 * https://www.alanarnette.com/everest/everestsouthroutes.php
 * Camp 4 combines that page's Yellow Band, Geneva Spur and South Col times.
 */
export const PUBLISHED_HOURS: Record<string, [low: number, high: number]> = {
  "camp-1": [3, 6],
  "camp-2": [2, 3],
  "camp-3": [3, 7],
  "camp-4": [3, 6],
  balcony: [3, 6],
  "south-summit": [3, 5],
  summit: [1, 2],
};

/** How hard the ground is to each checkpoint, tuned so average times match the published ones. */
export const TERRAIN: Record<string, number> = {
  "camp-1": 0.75,
  "camp-2": 0.75,
  "camp-3": 0.9,
  "camp-4": 0.67,
  balcony: 0.95,
  "south-summit": 1.05,
  summit: 1.1,
};

/** Days from reaching Base Camp to standing on the summit, not counting the way down. Includes
 * acclimatisation, rest and waiting for weather. */
export const EXPEDITION_DAYS = {
  low: 36,
  high: 48,
  sources: [
    { name: "Alpine Ascents", url: "https://www.alpineascents.com/climbs/mount-everest/itinerary/" },
    { name: "Alan Arnette", url: "https://www.alanarnette.com/everest/everestsouthroutes.php" },
  ],
};
