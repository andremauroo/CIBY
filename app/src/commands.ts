import { normalizeIngredient, ingredientLabel } from "./catalog";
import {
  artFor,
  convert,
  formatAmount,
  isoDay,
  mealInfo,
  occasionLabel,
  parseQuantity,
  type Food,
  type State,
  type RecipeRef,
  type MealSlot,
} from "./domain";
import {
  defaultPlace,
  dishAsFood,
  dishOf,
  findRecipe,
  isGroup,
  numberWords,
  readFood,
  recipeRows,
  shoppingPlan,
  splitFoods,
  toNumber,
  toPantryRow,
  type PantryRow,
  type ShoppingRow,
} from "./ingredientLists";
import { shoppingId, shoppingKey, addShoppingIngredients } from "./shopping";
import type { FridgyAction } from "./fridgy";

type Measure = Pick<Food, "quantity" | "unit">;
export type EditAction =
  | ({ type: "dispensa"; name: string; place: Food["place"] } & Measure)
  | { type: "togli-dispensa"; name: string; amount?: Measure }
  | {
      type: "spesa-lista";
      /** Set for a recipe: what the pantry already covers is left out. */
      title?: string;
      servings?: number;
      /** The person also wants what the pantry already covers. */
      all?: boolean;
      items: ShoppingRow[];
    }
  | {
      type: "dispensa-lista";
      title?: string;
      servings?: number;
      items: PantryRow[];
    }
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
/** Every ingredient of a known recipe, for the list or for the pantry. */
export function recipeAction(
  ref: RecipeRef,
  servings: number,
  target: "spesa" | "dispensa",
): EditAction {
  const items = recipeRows(ref, servings);
  const { title } = mealInfo(ref);
  return target === "spesa"
    ? { type: "spesa-lista", title, servings, items }
    : {
        type: "dispensa-lista",
        title,
        servings,
        items: items.map(toPantryRow),
      };
}
const verbs =
  /^(aggiung\w*|mett\w*|inser\w*|programma\w*|pianifica\w*|rimuov\w*|togli\w*|elimina\w*|cancella\w*)\s+(.+)$/;
export function localCommand(
  input: string,
): { text: string; actions: FridgyAction[] } | null {
  const s = normalizeIngredient(input)
    .replace(/[.!?]+$/, "")
    .replace(/,? (?:per favore|grazie)$/, "")
    .replace(
      /^(?:(?:ciao|ehi|fridgy|puoi|potresti|per favore|mi|vorrei|voglio)[, ]+)+/,
      "",
    );
  const command = s.match(verbs);
  if (!command) return null;
  const remove = /^(rimuov|togli|elimina|cancella)/.test(command[1]);
  // Matching ignores accents; names keep them as the person wrote them.
  const accents = new Map(
    input
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .map((w) => [normalizeIngredient(w), w] as const),
  );
  const restore = (name: string) =>
    name.replace(/[a-zA-Z]+/g, (w) => {
      const original = accents.get(w.toLowerCase());
      if (!original) return w;
      return /^[A-Z]/.test(w)
        ? original.charAt(0).toUpperCase() + original.slice(1)
        : original;
    });
  const ask = (text: string) => ({ text, actions: [] });
  const propose = (action: FridgyAction) => ({
    text: "Confermi questa modifica?",
    actions: [action],
  });
  const body = command[2];
  const target = body.match(
    /\b(?:(?:nella|dalla|alla|in|dal|nel|al|da|sulla) )?(?:(?:mia|nostra) )?(lista della spesa|lista spesa|spesa|dispensa|frigorifero|frigo|lista)\b/,
  );
  const rest = (target ? body.replace(target[0], "") : body)
    .replace(/\s+/g, " ")
    .trim();
  if (!remove && /^(aggiung|mett|inser)/.test(command[1])) {
    const count = rest.match(
      new RegExp(
        `\\s+per (\\d+|${numberWords})(?: (?:persone?|porzion[ei]))?$`,
      ),
    );
    const servings = Math.min(
      12,
      Math.max(1, Math.round((count && toNumber(count[1])) || 2)),
    );
    const text = count ? rest.slice(0, count.index) : rest;
    const dish = dishOf(text);
    const ref = dish ? findRecipe(dish) : target ? dishAsFood(text) : null;
    if (ref)
      return {
        text: "Ecco gli ingredienti. Controlla e conferma.",
        actions: [
          recipeAction(
            ref,
            servings,
            target && !/spesa|lista/.test(target[1]) ? "dispensa" : "spesa",
          ),
        ],
      };
    if (dish && target)
      return ask(
        `Non ho «${restore(dish)}» nel ricettario e senza AI non conosco i suoi ingredienti. Scrivimeli separati da virgole, ad esempio «Aggiungi farina, uova e latte alla spesa».`,
      );
  }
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
    const id = findRecipe(title);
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
  const parts = splitFoods(rest);
  if (!parts.length) return ask("Quale alimento vuoi modificare?");
  if (parts.some(isGroup))
    return ask(
      "Dimmi i singoli alimenti separati da virgole, oppure «gli ingredienti per» seguito dal nome di una ricetta.",
    );
  const foods = parts.map(readFood);
  if (foods.some((f) => !f || f.name.length > 80))
    return ask("Indica una quantità positiva e un alimento.");
  const named = foods.map((f) => ({ ...f!, name: restore(f!.name) }));
  const confirm = (actions: FridgyAction[]) => ({
    text:
      actions.length > 1
        ? "Confermi queste modifiche?"
        : "Confermi questa modifica?",
    actions,
  });
  if (/spesa|lista/.test(target[1])) {
    if (remove)
      return confirm(named.map(({ name }) => ({ type: "togli-spesa", name })));
    if (named.length === 1 && !named[0].quantity)
      return propose({ type: "spesa", name: named[0].name });
    return propose({
      type: "spesa-lista",
      items: named.map(({ name, quantity, unit }) => ({
        name,
        measure: quantity ? formatAmount(quantity, unit) : "",
      })),
    });
  }
  if (remove)
    return confirm(
      named.map(({ name, quantity, unit }) => ({
        type: "togli-dispensa",
        name,
        ...(quantity ? { amount: { quantity, unit } } : {}),
      })),
    );
  const unknown = named.filter((f) => !f.quantity).map((f) => f.name);
  if (unknown.length)
    return ask(
      `Quanto ne aggiungo? Manca la quantità di: ${unknown.join(", ")}. Scrivi ad esempio «Aggiungi 250 g di riso e 2 mele in dispensa».`,
    );
  const items: PantryRow[] = named.map(({ name, quantity, unit }) => ({
    name,
    quantity: quantity!,
    unit,
    place: target[1].startsWith("frigo") ? "Frigo" : defaultPlace(name),
  }));
  return propose(
    items.length === 1
      ? { type: "dispensa", ...items[0] }
      : { type: "dispensa-lista", items },
  );
}

const people = (n = 2) => (n === 1 ? "1 persona" : `${n} persone`);
/** Shown above the button, so the person knows exactly what is added. */
export type EditDetails = {
  title?: string;
  rows: { name: string; detail: string }[];
  notes: string[];
  /** Some ingredients were left out because the pantry covers them. */
  skipped?: boolean;
};
export function previewEdit(
  state: State,
  a: EditAction | { type: "spesa"; name: string },
): { label: string; apply?: () => State; details?: EditDetails } {
  if (a.type === "spesa-lista") {
    const source = a.title ?? "Suggerito da Fridgy";
    const { add, have, listed, again } = shoppingPlan(
      state,
      a.items,
      !!a.title && !a.all,
      source,
    );
    const names = (rows: ShoppingRow[]) => rows.map((r) => r.name).join(", ");
    const details: EditDetails = {
      title: a.title && `${a.title} · ${people(a.servings)}`,
      rows: add.map((r) => ({
        name: r.name,
        detail: again.includes(r) ? `+ ${r.measure}` : r.measure,
      })),
      skipped: have.length > 0,
      notes: [
        ...(have.length ? [`Hai già in dispensa: ${names(have)}`] : []),
        ...(again.length
          ? [`Già nella lista, si aggiunge la dose: ${names(again)}`]
          : []),
        ...(listed.length ? [`Già nella lista: ${names(listed)}`] : []),
      ],
    };
    if (!add.length)
      return {
        label: a.title ? "Non manca nulla da aggiungere" : "Già nella lista",
        details,
      };
    return {
      label:
        add.length === 1
          ? `Aggiungi ${add[0].name} alla spesa`
          : `Aggiungi ${add.length} ${a.title ? "ingredienti" : "alimenti"} alla spesa`,
      details,
      apply: () => {
        const wanted = new Set(add.map((r) => shoppingKey(r.name)));
        return {
          ...state,
          shopping: addShoppingIngredients(
            // Bought earlier and needed again: back among the things to buy.
            state.shopping.map((i) =>
              wanted.has(shoppingKey(i.name)) ? { ...i, checked: false } : i,
            ),
            add,
            a.title
              ? { id: `fridgy:${a.title}`, title: a.title }
              : { id: "fridgy", title: source },
          ),
        };
      },
    };
  }
  if (a.type === "dispensa-lista") {
    const guessed = a.items.filter((r) => r.guessed).map((r) => r.name);
    return {
      label: `Aggiungi ${a.items.length} ${a.title ? "ingredienti" : "alimenti"} in dispensa`,
      details: {
        title: a.title && `${a.title} · ${people(a.servings)}`,
        rows: a.items.map((r) => ({
          name: r.name,
          detail: `${formatAmount(r.quantity, r.unit)} · ${r.place}`,
        })),
        notes: guessed.length
          ? [`Quantità da verificare: ${guessed.join(", ")}`]
          : [],
      },
      apply: () =>
        a.items.reduce(
          (next, { name, quantity, unit, place }) =>
            previewEdit(next, {
              type: "dispensa",
              name,
              quantity,
              unit,
              place,
            }).apply?.() ?? next,
          state,
        ),
    };
  }
  if (a.type === "dispensa") {
    const label = `Aggiungi ${a.name} · ${formatAmount(a.quantity, a.unit)} · ${a.place}`;
    const existing = state.foods.filter(
      (f) =>
        f.quantity > 0 &&
        matches(f.name, a.name) &&
        f.place === a.place &&
        convert(a.quantity, a.unit, f.unit) !== null &&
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
                        Math.round(
                          (f.quantity + convert(a.quantity, a.unit, f.unit)!) *
                            1000,
                        ) / 1000,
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
