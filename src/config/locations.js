export const LOCATIONS = {
  OLD_HOUSE: "Old House Of Pool",
  NEW_HOUSE: "New House Of Pool",
};

export const POOL_RATE_PER_MIN = 2.5; // PS5 per-minute rate
export const TURF_RATE_PER_HOUR = 1200;
export const TT_RATE_PER_HOUR = 200;

export const OLD_HOUSE_POOL_RATES = {
  "Table 1": 300,
  "Table 5": 300,
  "Table 2": 240,
  "Table 3": 240,
  "Table 4": 240,
  "Table 6": 240,
  "Table 7": 240,
  "Table 15": 240,
  "Table 8": 180,
  "Table 9": 180,
  "Table 10": 180,
  "Table 11": 180,
  "Table 12": 180,
  "Table 13": 180,
  "Table 14": 180,
  "Table Tennis 1": 200,
  "Table Tennis 2": 200,
};

export const NEW_HOUSE_POOL_RATES = {
  "Table 1": 180,
  "Table 2": 180,
  "Table 3": 180,
  "Table 4": 180,
  "Table 5": 180,
  "Table 6": 180,
  "Table 7": 240,
  "Table 8": 180,
  "Table 9": 240,
};

export const OLD_HOUSE_CONFIG = {
  tables: Array.from({ length: 15 }, (_, i) => `Table ${i + 1}`),
  row1: ["Table 1", "Table 2", "Table 3", "Table 4", "Table 5", "Table 6", "Table 7"],
  row2: ["Table 8", "Table 9", "Table 10", "Table 11", "Table 12", "Table 13", "Table 14", "Table 15"],
  ps: Array.from({ length: 8 }, (_, i) => `Controller ${i + 1}`),
  tt: ["Table Tennis 1", "Table Tennis 2"],
  turf: ["Turf"],
};

export const NEW_HOUSE_CONFIG = {
  tables: Array.from({ length: 9 }, (_, i) => `Table ${i + 1}`),
  floor1: ["Table 1", "Table 2", "Table 3", "Table 4", "Table 5"],
  floor2: ["Table 6", "Table 7", "Table 8", "Table 9"],
  ps: Array.from({ length: 8 }, (_, i) => `Controller ${i + 1}`),
  tt: [],
  turf: [],
};

export const DEFAULT_ITEM_PRICES = {
  Lays: 20,
  Tin: 40,
  "KitKat (Small)": 35,
  "KitKat (Large)": 50,
  "Drinks (Glass)": 20,
  Water: 20,
};

export const getTableSize = (table, location = LOCATIONS.OLD_HOUSE) => {
  const rates = location === LOCATIONS.OLD_HOUSE ? OLD_HOUSE_POOL_RATES : NEW_HOUSE_POOL_RATES;
  const price = rates[table] || 0;
  if (price === 300) return "Large";
  if (price === 240) return "Medium";
  if (price === 180) return "Small";
  return "";
};

export const getHourlyRate = (table, location = LOCATIONS.OLD_HOUSE) => {
  const rates = location === LOCATIONS.OLD_HOUSE ? OLD_HOUSE_POOL_RATES : NEW_HOUSE_POOL_RATES;
  return rates[table] || 0;
};

export const detectGameType = (tableName) => {
  if (!tableName || typeof tableName !== "string") return "Other";
  const lower = tableName.toLowerCase();
  if (lower === "turf advance") return "Turf Advance";
  if (lower.includes("table tennis")) return "Table Tennis";
  if (lower.startsWith("table ")) return "Snooker Table";
  if (lower.includes("controller") || lower.includes("ps5") || lower.includes("play station")) return "Play Station";
  if (lower.includes("turf")) return "Turf";
  if (lower === "food") return "FOOD";
  return "Other";
};

