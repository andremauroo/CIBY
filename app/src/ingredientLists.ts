import { catalogMeals, ingredientLabel, normalizeIngredient } from "./catalog";
import {
  artFor,
  canonical,
  catalogMealFor,
  convert,
  formatAmount,
  isLocalRecipe,
  mealInfo,
  mealNeeds,
  parseMeasure,
  parseQuantity,
  purchaseDefaults,
  recipes,
  type Food,
  type RecipeId,
  type RecipeRef,
  type State,
} from "./domain";
import { shoppingKey } from "./shopping";

/** An ingredient to buy: the measure is a reference, never a purchase total. */
export type ShoppingRow = { name: string; measure: string };
export type PantryRow = {
  name: string;
  quantity: number;
  unit: Food["unit"];
  place: Food["place"];
  /** The recipe gives no usable quantity: one pack, for the person to check. */
  guessed?: boolean;
};

export const recipeRefs: RecipeRef[] = [
  ...(Object.keys(recipes) as RecipeId[]),
  ...catalogMeals.map((m) => `catalog:${m.id}` as const),
];
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Which recipe does the person mean? ---------- */
const fillers = new Set(
  "a al alla allo alle ai agli di del della dello dei delle degli e ed con in la il lo le gli i l un una uno d da pasta spaghetti piatto ricetta classica classico".split(
    " ",
  ),
);
const words = (s: string) =>
  normalizeIngredient(s)
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !fillers.has(w));
/**
 * "la carbonara" finds "Spaghetti alla carbonara". Every word must appear in
 * the title, so "carbonara di zucchine" is a different dish, not a match; an
 * ambiguous name finds nothing.
 */
export function findRecipe(dish: string): RecipeRef | null {
  const wanted = normalizeIngredient(dish);
  const exact = recipeRefs.find(
    (r) => normalizeIngredient(mealInfo(r).title) === wanted,
  );
  if (exact) return exact;
  const asked = words(dish);
  if (!asked.length) return null;
  const found = recipeRefs
    .map((ref) => ({ ref, title: words(mealInfo(ref).title) }))
    .filter(({ title }) => asked.every((w) => title.includes(w)))
    .map((f) => ({ ...f, extra: f.title.length - new Set(asked).size }))
    .filter((f) => f.extra <= 1)
    .sort((a, b) => a.extra - b.extra);
  const best = found.filter((f) => f.extra === found[0].extra);
  return new Set(best.map((f) => f.title.join(" "))).size === 1
    ? best[0].ref
    : null;
}

/* ---------- From a recipe to its ingredients ---------- */
function scaleMeasure(measure: string, factor: number, from: number) {
  const m = measure.trim();
  const match = m.match(/^(\d+(?:[.,]\d+)?)(\D*)$/);
  if (!match) return factor === 1 || !/\d|½/.test(m) ? m : `${m} (per ${from})`;
  const value = Number(match[1].replace(",", ".")) * factor;
  const weighed = /^\s*(?:g|kg|ml|l)\b/.test(match[2]);
  const shown = weighed ? Math.round(value * 100) / 100 : Math.ceil(value);
  return `${shown.toLocaleString("it-IT")}${match[2]}`;
}
/** Yolks and whites are bought as eggs; tap water is not bought. */
function toBuy(rows: ShoppingRow[]) {
  const result: ShoppingRow[] = [];
  for (const row of rows) {
    if (/^acqua$/i.test(row.name.trim())) continue;
    const name = /^(tuorl[oi]|album[ei])\b/i.test(row.name) ? "Uova" : row.name;
    const same = result.find((r) => shoppingKey(r.name) === shoppingKey(name));
    if (!same) {
      result.push({ name, measure: row.measure });
      continue;
    }
    const a = parseMeasure(same.measure);
    const b = parseMeasure(row.measure);
    const sum = a && b ? convert(b.quantity, b.unit, a.unit) : null;
    same.measure =
      a && sum !== null
        ? formatAmount(a.quantity + sum, a.unit)
        : [same.measure, row.measure].filter(Boolean).join(" + ");
  }
  return result;
}
export function recipeRows(ref: RecipeRef, servings: number): ShoppingRow[] {
  const meal = isLocalRecipe(ref) ? null : catalogMealFor(ref);
  if (!meal)
    return mealNeeds(ref, servings).map(({ name, measure }) => ({
      name,
      measure,
    }));
  const from = meal.servings || servings;
  return toBuy(
    meal.ingredients.map((i) => ({
      name: ingredientLabel(i.name),
      measure: scaleMeasure(i.measure, servings / from, from),
    })),
  );
}
const dryGoods =
  /pasta|spaghett|rigaton|ditalon|\bpipe\b|maltagliat|penne|fusill|linguin|bucatin|farin|semol|zuccher|\bsale\b|\bpepe\b|\bolio\b|aceto|passata|pelati|concentrato|cipoll|aglio|scalogn|fagiol|lenticch|\bceci\b|\briso\b|zafferano|noce moscata|origano|secc[oa]|\bpane\b|biscott|savoiard|lievito|cacao|cioccolat|noodle|arachid|miele|caffe/;
export const defaultPlace = (name: string): Food["place"] =>
  dryGoods.test(normalizeIngredient(name))
    ? "Dispensa"
    : purchaseDefaults(name).place;
export const toPantryRow = ({ name, measure }: ShoppingRow): PantryRow => {
  const parsed = parseMeasure(measure);
  return {
    name,
    place: defaultPlace(name),
    ...(parsed ?? { quantity: 1, unit: "confezioni" as const, guessed: true }),
  };
};

/* ---------- Foods written by the person ---------- */
const numbers: Record<string, number> = {
  mezzo: 0.5,
  mezza: 0.5,
  un: 1,
  uno: 1,
  una: 1,
  due: 2,
  tre: 3,
  quattro: 4,
  cinque: 5,
  sei: 6,
};
export const numberWords = Object.keys(numbers).join("|");
export const toNumber = (raw: string) =>
  numbers[raw] ?? parseQuantity(raw) ?? null;
const unitWords: [RegExp, Food["unit"], number][] = [
  [/^(?:kg|chil[oi])$/, "kg", 1],
  [/^(?:g|gr|gramm[oi])$/, "g", 1],
  [/^ett[oi]$/, "g", 100],
  [/^ml$/, "ml", 1],
  [/^(?:l|litr[oi])$/, "l", 1],
  [/^pezz[oi]$/, "pezzi", 1],
  [
    /^(?:confezion[ei]|pacc(?:o|hi|hetto|hetti)|bottigli[ae]|scatol[ae]|vasett[oi]|barattol[oi]|lattin[ae])$/,
    "confezioni",
    1,
  ],
];
export type WrittenFood = {
  name: string;
  quantity: number | null;
  unit: Food["unit"];
};
const itemPattern = new RegExp(
  `^(?:(\\d+(?:[.,]\\d+)?)\\s*|(${numberWords})\\s+)?(?:([a-z]+)\\s+(?:di |d')?)?(.+)$`,
);
/** "2 l di latte", "mezzo chilo di pane", "le uova". Input already normalized. */
export function readFood(raw: string): WrittenFood | null {
  const text = raw
    .trim()
    .replace(/^un po' (?:di |d')/, "")
    .replace(
      /^(?:il |la |le |gli |lo |i |l'|dei |delle |degli |del |della |dell'|dello |di )/,
      "",
    );
  const match = text.match(itemPattern);
  if (!match) return null;
  const [, digits, word, maybeUnit] = match;
  let name = match[4];
  const unit = maybeUnit && unitWords.find(([p]) => p.test(maybeUnit));
  // Not a unit: the word belongs to the name ("pecorino romano").
  if (maybeUnit && !unit)
    name = text.slice((digits ?? word ?? "").length).trim();
  const given = digits ?? word;
  const quantity = given ? toNumber(given) : unit ? 1 : null;
  name = name.replace(/^(?:di |d')/, "").trim();
  if (!name || /^\d/.test(name) || (given && !quantity)) return null;
  return {
    name: capitalize(name),
    quantity: quantity && unit ? quantity * unit[2] : quantity,
    unit: unit ? unit[1] : "pezzi",
  };
}
/** Commas and "e" separate foods; the comma of "0,5" does not. */
export const splitFoods = (text: string) =>
  text
    .split(/\s*;\s*|,\s+|,(?=\D)|\s+ed?\s+/)
    .map((s) => s.replace(/^ed?\s+/, "").trim())
    .filter(Boolean);
/** A description of a group ("gli ingredienti per…") is never one food. */
export const isGroup = (name: string) => {
  const n = normalizeIngredient(name);
  return (
    /\b(?:ingredient\w*|aliment\w*|occorrente|necessari\w*|ricett\w*|prodott\w*|roba|cos[ae]|tutt[oi]|quell[oi]|serve|servono|manca|mancano)\b/.test(
      n,
    ) ||
    /\bper (?:preparar\w*|far\w*|cucinar\w*|la|il|lo|le|gli|i|un|una|uno)\b/.test(
      n,
    ) ||
    n.length > 60
  );
};
/** The dish in "gli ingredienti che servono per preparare una carbonara". */
export function dishOf(text: string): string | null {
  const match = text.match(
    /\b(?:ingredient\w*|aliment\w*|occorrente|necessario|prodott\w*|roba|cos[ae]|tutt[oi]|quell[oi]|cio)\b.*?\b(?:(?:per|a) (?:(?:preparar\w*|far\w*|cucinar\w*|realizzar\w*)\s+)?|(?:della|dello|delle|degli|del|dei|di) |dell')(.+)$/,
  );
  return (
    match?.[1]
      .replace(
        /^(?:(?:la |una )?ricetta (?:della |dello |delle |del |dei |di |dell'))/,
        "",
      )
      .replace(
        /^(?:il |la |le |gli |lo |i |l'|un |una |uno |un'|dei |delle |degli |della |del )/,
        "",
      )
      .trim() || null
  );
}
/** A dish named as if it were a food ("aggiungi la carbonara alla spesa"). */
export const dishAsFood = (name: string) =>
  canonical(name) || artFor(name) !== "basket.webp" ? null : findRecipe(name);

/* ---------- What is really missing ---------- */
const sameFood = (a: string, b: string) =>
  normalizeIngredient(ingredientLabel(a)) ===
    normalizeIngredient(ingredientLabel(b)) ||
  (canonical(a) !== null && canonical(a) === canonical(b));
function inStock(state: State, row: ShoppingRow) {
  const foods = state.foods.filter(
    (f) => f.quantity > 0 && sameFood(f.name, row.name),
  );
  if (!foods.length) return false;
  const need = parseMeasure(row.measure);
  // "q.b.": having some is enough. A number must be covered, in its own unit.
  if (!need) return !/\d/.test(row.measure);
  const total = foods.reduce(
    (sum, f) => sum + (convert(f.quantity, f.unit, need.unit) ?? 0),
    0,
  );
  return total >= need.quantity;
}
/** Foods the person names are always added; a recipe skips what is covered. */
export function shoppingPlan(
  state: State,
  rows: ShoppingRow[],
  recipe: boolean,
  source: string,
) {
  const all = toBuy(rows);
  const have = recipe ? all.filter((r) => inStock(state, r)) : [];
  const rest = all.filter((r) => !have.includes(r));
  const inList = (r: ShoppingRow) =>
    state.shopping.find(
      (i) => !i.checked && shoppingKey(i.name) === shoppingKey(r.name),
    );
  // Listed for another recipe: this dose is added next to the other one.
  const listed = rest.filter((r) => {
    const item = inList(r);
    return (
      item &&
      (!r.measure ||
        item.sources.some((s) => s.title === source && s.measure === r.measure))
    );
  });
  const add = rest.filter((r) => !listed.includes(r));
  return { have, listed, add, again: add.filter(inList) };
}
