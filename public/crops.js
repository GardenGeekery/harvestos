// HarvestOS crop dataset. Windows are taught as planning estimates derived
// from general horticultural norms (days/weeks relative to average frost
// dates) — the UI labels them as estimates. Add crops freely; keep values
// conservative and sourced from standard seed-packet practice.
export const CROPS = [
  { id: "tomato", name: "Tomato", sun: "Full sun", spacing: "60 cm (24 in)", season: "spring", sowWeeksFromLastFrost: [0, 2], indoorWeeksBeforeFrost: [-8, -6], germDays: [6, 14], harvestDays: [70, 90], tender: true, unit: "pieces" },
  { id: "pepper", name: "Pepper", sun: "Full sun", spacing: "45 cm (18 in)", season: "spring", sowWeeksFromLastFrost: [2, 4], indoorWeeksBeforeFrost: [-10, -8], germDays: [10, 21], harvestDays: [70, 95], tender: true, unit: "pieces" },
  { id: "eggplant", name: "Eggplant / Aubergine", sun: "Full sun", spacing: "60 cm (24 in)", season: "spring", sowWeeksFromLastFrost: [2, 4], indoorWeeksBeforeFrost: [-9, -7], germDays: [10, 21], harvestDays: [75, 100], tender: true, unit: "pieces" },
  { id: "cucumber", name: "Cucumber", sun: "Full sun", spacing: "50 cm (20 in)", season: "spring", sowWeeksFromLastFrost: [0, 4], germDays: [4, 10], harvestDays: [50, 70], tender: true, unit: "pieces" },
  { id: "zucchini", name: "Zucchini / Courgette", sun: "Full sun", spacing: "90 cm (36 in)", season: "spring", sowWeeksFromLastFrost: [0, 4], germDays: [4, 10], harvestDays: [45, 65], tender: true, unit: "pieces" },
  { id: "pumpkin", name: "Pumpkin / Winter squash", sun: "Full sun", spacing: "150 cm (59 in)", season: "spring", sowWeeksFromLastFrost: [0, 3], germDays: [7, 14], harvestDays: [90, 120], tender: true, unit: "pieces" },
  { id: "beans", name: "Green beans (bush)", sun: "Full sun", spacing: "10 cm (4 in)", season: "spring", sowWeeksFromLastFrost: [0, 6], germDays: [7, 14], harvestDays: [55, 70], tender: true, unit: "g" },
  { id: "sweetcorn", name: "Sweetcorn", sun: "Full sun", spacing: "45 cm (18 in)", season: "spring", sowWeeksFromLastFrost: [-1, 4], germDays: [7, 14], harvestDays: [65, 90], tender: true, unit: "pieces" },
  { id: "lettuce", name: "Lettuce", sun: "Partial shade ok", spacing: "25 cm (10 in)", season: "spring", sowWeeksFromLastFrost: [-4, 8], germDays: [3, 10], harvestDays: [30, 60], tender: false, unit: "heads" },
  { id: "spinach", name: "Spinach", sun: "Partial shade ok", spacing: "15 cm (6 in)", season: "spring", sowWeeksFromLastFrost: [-6, 4], germDays: [7, 21], harvestDays: [35, 55], tender: false, unit: "g" },
  { id: "kale", name: "Kale", sun: "Full sun to partial", spacing: "40 cm (16 in)", season: "spring", sowWeeksFromLastFrost: [-4, 8], indoorWeeksBeforeFrost: [-6, -4], germDays: [5, 12], harvestDays: [50, 75], tender: false, unit: "g" },
  { id: "carrot", name: "Carrot", sun: "Full sun", spacing: "5 cm (2 in)", season: "spring", sowWeeksFromLastFrost: [-2, 10], germDays: [14, 28], harvestDays: [60, 85], tender: false, unit: "g" },
  { id: "beetroot", name: "Beetroot / Beet", sun: "Full sun", spacing: "10 cm (4 in)", season: "spring", sowWeeksFromLastFrost: [-3, 10], germDays: [10, 20], harvestDays: [55, 75], tender: false, unit: "pieces" },
  { id: "radish", name: "Radish", sun: "Full sun", spacing: "5 cm (2 in)", season: "spring", sowWeeksFromLastFrost: [-4, 12], germDays: [3, 7], harvestDays: [25, 40], tender: false, unit: "pieces" },
  { id: "peas", name: "Peas", sun: "Full sun", spacing: "5 cm (2 in)", season: "spring", sowWeeksFromLastFrost: [-6, -1], germDays: [7, 14], harvestDays: [60, 80], tender: false, unit: "g" },
  { id: "potato", name: "Potato", sun: "Full sun", spacing: "35 cm (14 in)", season: "spring", sowWeeksFromLastFrost: [-2, 3], germDays: [14, 28], harvestDays: [80, 120], tender: false, unit: "g" },
  { id: "onion", name: "Onion (sets)", sun: "Full sun", spacing: "10 cm (4 in)", season: "spring", sowWeeksFromLastFrost: [-4, 2], germDays: [14, 21], harvestDays: [90, 130], tender: false, unit: "pieces" },
  { id: "garlic", name: "Garlic", sun: "Full sun", spacing: "15 cm (6 in)", season: "fall", sowWeeksFromFirstFrost: [-6, -4], germDays: [14, 35], harvestDays: [220, 260], tender: false, unit: "heads" },
  { id: "broccoli", name: "Broccoli", sun: "Full sun", spacing: "45 cm (18 in)", season: "spring", sowWeeksFromLastFrost: [-2, 3], indoorWeeksBeforeFrost: [-6, -4], germDays: [7, 14], harvestDays: [60, 90], tender: false, unit: "heads" },
  { id: "cauliflower", name: "Cauliflower", sun: "Full sun", spacing: "55 cm (22 in)", season: "spring", sowWeeksFromLastFrost: [-2, 3], indoorWeeksBeforeFrost: [-7, -5], germDays: [7, 14], harvestDays: [75, 100], tender: false, unit: "heads" },
  { id: "basil", name: "Basil", sun: "Full sun", spacing: "25 cm (10 in)", season: "spring", sowWeeksFromLastFrost: [1, 6], indoorWeeksBeforeFrost: [-4, -2], germDays: [5, 10], harvestDays: [30, 60], tender: true, unit: "g" },
  { id: "cilantro", name: "Cilantro / Coriander", sun: "Partial shade ok", spacing: "15 cm (6 in)", season: "spring", sowWeeksFromLastFrost: [-4, 4], germDays: [7, 14], harvestDays: [40, 60], tender: false, unit: "g" },
  { id: "strawberry", name: "Strawberry", sun: "Full sun", spacing: "35 cm (14 in)", season: "spring", sowWeeksFromLastFrost: [-8, -2], germDays: [21, 35], harvestDays: [330, 400], tender: false, unit: "pieces", perennialNote: "Perennial: first full crop typically arrives the following season." },
  { id: "tomato-cherry", name: "Cherry tomato", sun: "Full sun", spacing: "60 cm (24 in)", season: "spring", sowWeeksFromLastFrost: [0, 2], indoorWeeksBeforeFrost: [-8, -6], germDays: [6, 14], harvestDays: [60, 80], tender: true, unit: "pieces" }
];
