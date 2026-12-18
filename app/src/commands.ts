import { catalogMeals, normalizeIngredient, ingredientLabel } from "./catalog";
import {
  artFor,
  convert,
  formatAmount,
  isoDay,
  mealInfo,
  occasionLabel,
  parseQuantity,
  purchaseDefaults,
  recipes,
  type Food,
  type State,
  type RecipeId,
  type RecipeRef,
  type MealSlot,
} from "./domain";
import { shoppingId, shoppingKey, addShoppingIngredients } from "./shopping";
import type { FridgyAction } from "./fridgy";

type Measure = Pick<Food, "quantity" | "unit">;
export type EditAction =
  | ({ type: "dispensa"; name: string; place: Food["place"] } & Measure)
  | { type: "togli-dispensa"; name: string; amount?: Measure }
  | { type: "togli-spesa"; name: string }
  | { type: "togli-pasto"; date: string; slot: MealSlot };
const units: Record<string, Food["unit"]> = {
  pezzo: "pezzi",
  pezzi: "pezzi",
  confezione: "confezioni",
  confezioni: "confezioni",
  g: "g",
  grammi: "g",
  kg: "kg",
  ml: "ml",
  l: "l",
  litro: "l",
  litri: "l",
};
export function editTag(
  type: string,
  args: string[],
  today: Date,
): EditAction | null {
  const [name, n, u, p] = args;
  if (
    type === "togli-pasto" &&
    args.length === 2 &&
    /^[0-6]$/.test(name) &&
    /^(pranzo|cena)$/i.test(n)
  )
    return {
      type,
      date: isoDay(+name, today),
      slot: n.toLowerCase() === "pranzo" ? "Pranzo" : "Cena",
    };
  if (!name || name.length > 80 || /[\[\]\n]/.test(name)) return null;
  if (
    (type === "togli-spesa" || type === "togli-dispensa") &&
    args.length === 1
  )
    return { type, name };
  const quantity = parseQuantity(n || "");
  if (!quantity || !Object.hasOwn(units, u)) return null;
  const unit = units[u];
  if (
    type === "dispensa" &&
    args.length === 4 &&
    (p === "Frigo" || p === "Dispensa")
  )
    return { type, name, quantity, unit, place: p };
  if (type === "togli-dispensa" && args.length === 3)
    return { type, name, amount: { quantity, unit } };
  return null;
}
const clean = (s: string) =>
  normalizeIngredient(s)
    .replace(/[.!?]+$/, "")
    .replace(/^(?:il |la |le |gli |lo |i |l')/, "");
const matches = (x: string, y: string) =>
  clean(x) === clean(y) ||
  ingredientLabel(clean(x)) === ingredientLabel(clean(y));
const refs: RecipeRef[] = [
  ...(Object.keys(recipes) as RecipeId[]),
  ...catalogMeals.map((m) => `catalog:${m.id}` as const),
];
export function localCommand(
  input: string,
): { text: string; actions: FridgyAction[] } | null {
  const s = normalizeIngredient(input)
    .replace(/[.!?]+$/, "")
    .replace(/^(?:puoi |per favore )/, "");
  const command = s.match(
    /^(aggiungi|metti|inserisci|programma|pianifica|rimuovi|togli|elimina|cancella)\s+(.+)$/,
  );
  if (!command) return null;
  const remove = /^(rimuovi|togli|elimina|cancella)$/.test(command[1]);
  const ask = (text: string) => ({ text, actions: [] });
  const propose = (action: FridgyAction) => ({
    text: "Confermi questa modifica?",
    actions: [action],
  });
  const body = command[2];
  const target = body.match(
    /\b(?:(?:nella|dalla|alla|in|dal|nel|al|da|sulla) )?(lista della spesa|lista spesa|spesa|dispensa|frigo|lista)\b/,
  );
  if (!target) {
    const slot = /\b(pranzo)\b/.test(body)
      ? "Pranzo"
      : /\b(cena|stasera)\b/.test(body)
        ? "Cena"
        : null;
    if (!slot)
      return ask(
        "Indica la destinazione, ad esempio «Aggiungi il latte alla spesa» oppure «Programma la caprese domani a pranzo».",
      );
    const date = isoDay(
      body.includes("dopodomani") ? 2 : body.includes("domani") ? 1 : 0,
    );
    if (!/\b(oggi|domani|dopodomani|stasera)\b/.test(body))
      return ask(
        "Per quale giorno? Indica oggi, domani o dopodomani insieme al pasto.",
      );
    const title = clean(
      body
        .replace(
          /\b(?:per |a |di |la |il |da |del )?(?:pranzo|cena|stasera|oggi|domani|dopodomani|pasto|calendario)\b/g,
          "",
        )
        .replace(/\bper (?:1|2|uno|due)(?: persone?)?\s*$/, "")
        .replace(/\s+/g, " ")
        .trim(),
    );
    if (remove)
      return !title || title === "pasto"
        ? propose({ type: "togli-pasto", date, slot })
        : null;
    const id = refs.find((r) => clean(mealInfo(r).title) === title);
    return id
      ? propose({
          type: "settimana",
          date,
          slot,
          id,
          servings: /per (?:2|due)/.test(body) ? 2 : 1,
        })
      : ask(
          "Usa il nome del piatto come appare nel ricettario, ad esempio «Programma la caprese domani a pranzo».",
        );
  }
  const item = clean(body.replace(target[0], "").trim());
  if (!item || item.length > 80) return ask("Quale alimento vuoi modificare?");
  if (/ e |,\s/.test(item))
    return ask(
      "Scrivimi un alimento alla volta, indicando anche la quantità per la dispensa.",
    );
  if (target[1].includes("spesa") || target[1] === "lista") {
    const name = item.charAt(0).toUpperCase() + item.slice(1);
    return propose({ type: remove ? "togli-spesa" : "spesa", name });
  }
  const parts = item.match(
    /^(\d+(?:[.,]\d+)?|una\b|un\b|due\b|tre\b)\s*(?:(kg|g|ml|l|litri|litro|grammi|pezzi|pezzo|confezioni|confezione)\s+)?(?:di )?(.+)$/,
  );
  if (!parts)
    return remove
      ? propose({ type: "togli-dispensa", name: item })
      : ask(
          "Quanto ne aggiungo? Scrivi ad esempio «Aggiungi 250 g di riso in dispensa».",
        );
  const [, raw, u, foodName] = parts;
  const name = foodName.charAt(0).toUpperCase() + foodName.slice(1);
  const quantity = parseQuantity(
    ({ un: "1", una: "1", due: "2", tre: "3" } as Record<string, string>)[
      raw
    ] || raw,
  );
  if (!quantity || !name || /^\d/.test(name))
    return ask("Indica una quantità positiva e un alimento.");
  const unit = units[u] || "pezzi";
  return propose(
    remove
      ? { type: "togli-dispensa", name, amount: { quantity, unit } }
      : {
          type: "dispensa",
          name,
          quantity,
          unit,
          place: target[1] === "frigo" ? "Frigo" : purchaseDefaults(name).place,
        },
  );
}

export function previewEdit(
  state: State,
  a: EditAction | { type: "spesa"; name: string },
): { label: string; apply?: () => State } {
  if (a.type === "dispensa") {
    const label = `Aggiungi ${a.name} · ${formatAmount(a.quantity, a.unit)} · ${a.place}`;
    const existing = state.foods.filter(
      (f) =>
        f.quantity > 0 &&
        matches(f.name, a.name) &&
        f.place === a.place &&
        f.unit === a.unit &&
        !f.expires,
    );
    return {
      label,
      apply: () => ({
        ...state,
        foods:
          existing.length === 1
            ? state.foods.map((f) =>
                f === existing[0]
                  ? {
                      ...f,
                      quantity:
                        Math.round((f.quantity + a.quantity) * 1000) / 1000,
                    }
                  : f,
              )
            : [
                ...state.foods,
                {
                  id: shoppingId(),
                  name: a.name,
                  quantity: a.quantity,
                  unit: a.unit,
                  place: a.place,
                  art: artFor(a.name),
                  priority: false,
                },
              ],
      }),
    };
  }
  if (a.type === "togli-pasto") {
    const meal = state.week.find((m) => m.date === a.date && m.slot === a.slot);
    if (!meal || a.date < isoDay())
      return { label: "Nessun pasto da rimuovere per questa data" };
    return {
      label: `Togli ${mealInfo(meal.recipe).title} · ${occasionLabel(a)}`,
      apply: () => ({
        ...state,
        week: state.week.filter((m) => m.id !== meal.id),
      }),
    };
  }
  if (a.type === "spesa") {
    const found = state.shopping.find(
      (i) => shoppingKey(i.name) === shoppingKey(a.name),
    );
    if (found && !found.checked)
      return { label: `${a.name} è già nella lista` };
    return {
      label: `Aggiungi ${a.name} alla spesa`,
      apply: () => ({
        ...state,
        shopping: found
          ? state.shopping.map((i) =>
              i === found ? { ...i, checked: false } : i,
            )
          : addShoppingIngredients(
              state.shopping,
              [{ name: a.name, measure: "" }],
              { id: "fridgy", title: "Suggerito da Fridgy" },
            ),
      }),
    };
  }
  if (a.type === "togli-spesa") {
    const item = state.shopping.find(
      (i) => shoppingKey(i.name) === shoppingKey(a.name),
    );
    return item
      ? {
          label: `Togli ${item.name} dalla spesa`,
          apply: () => ({
            ...state,
            shopping: state.shopping.filter((i) => i.id !== item.id),
          }),
        }
      : { label: `${a.name} non è nella lista` };
  }
  const rows = state.foods.filter(
    (f) => f.quantity > 0 && matches(f.name, a.name),
  );
  if (rows.length !== 1)
    return {
      label: rows.length
        ? "Più scorte corrispondenti. Scegli la voce in Dispensa."
        : `${a.name} non presente in dispensa`,
    };
  const food = rows[0];
  const amount = a.amount
    ? convert(a.amount.quantity, a.amount.unit, food.unit)
    : food.quantity;
  if (!amount || amount > food.quantity)
    return {
      label: `Controlla quantità e unità · hai ${formatAmount(food.quantity, food.unit)} di ${food.name}`,
    };
  const left = Math.round((food.quantity - amount) * 1000) / 1000;
  return {
    label: `Togli ${formatAmount(amount, food.unit)} di ${food.name} dalla dispensa`,
    apply: () => ({
      ...state,
      foods: left
        ? state.foods.map((f) => (f === food ? { ...f, quantity: left } : f))
        : state.foods.filter((f) => f !== food),
    }),
  };
}
