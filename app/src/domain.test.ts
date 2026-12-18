import { catalogMeals } from "./catalog";
import {
  buildC6UsabilityScenario,
  buildUsabilityScenario,
} from "../tests/scenarios";
import { describe, it, expect } from "vitest";
import {
  canonical,
  matching,
  initialState,
  parseState,
  suggestions,
  consume,
  needs,
  convert,
  formatAmount,
  stockOf,
  available,
  parseMeasure,
  mealNeeds,
  cookMeal,
  parseQuantity,
  dishArt,
  artFor,
  purchaseDefaults,
  stockPurchases,
  recipes,
  ingredients,
  weekBalance,
  freeFoods,
  upcomingMeals,
  cookWeekMeal,
  isoDay,
  type RecipeId,
  useSoon,
  daysUntil,
  compareOptions,
} from "./domain";
describe("Contratti HCI: proposte e consumo separati", () => {
  it("esclude ricette senza ingredienti o tempo sufficienti", () => {
    expect(suggestions(initialState.foods)).toEqual(["frittata", "riso"]);
    expect(suggestions(initialState.foods, 2, 10)).toEqual([]);
    expect(suggestions(initialState.foods, 2, 20, ["uova"])).not.toContain(
      "frittata",
    );
  });
  it("spostare e ridurre porzioni non modifica le scorte", () => {
    const state = {
      ...initialState,
      week: initialState.week.map((m) => ({
        ...m,
        date: isoDay(1),
        slot: "Pranzo" as const,
        servings: 1,
      })),
    };
    expect(state.foods).toEqual(initialState.foods);
    expect(needs("frittata", 1)).toEqual({ zucchine: 1, uova: 2 });
  });
  it("conferma il consumo una volta sola e non sottrae quantità mancanti", () => {
    const consumed = consume(initialState);
    expect(consumed.foods.find((f) => f.id === "uova")?.quantity).toBe(0);
    expect(consume(consumed)).toEqual(consumed);
    expect(consume({ ...initialState, foods: [] })).toEqual({
      ...initialState,
      foods: [],
    });
  });
  it("riconosce alimenti reinseriti e non confonde nomi o unità modificati", () => {
    const renamed = initialState.foods.map((f) =>
      f.id === "uova" ? { ...f, name: "Carote" } : f,
    );
    expect(suggestions(renamed)).not.toContain("frittata");
    expect(
      suggestions([...renamed, { ...initialState.foods[1], id: "nuovo" }]),
    ).toContain("frittata");
    expect(
      suggestions(
        initialState.foods.map((f) =>
          f.id === "uova" ? { ...f, unit: "g" as const } : f,
        ),
      ),
    ).not.toContain("frittata");
  });
  it("recupera salvataggi corrotti e conserva quelli validi", () => {
    expect(parseState("not json")).toEqual(initialState);
    // A broken legacy plan is ignored; it never erases the rest.
    expect(
      parseState(JSON.stringify({ ...initialState, plan: { recipe: "fake" } })),
    ).toEqual(initialState);
    expect(parseState(JSON.stringify(initialState))).toEqual(initialState);
  });
});

it("un pasto del catalogo sottrae solo le quantità verificate", () => {
  const ref = "catalog:it-carbonara" as const;
  const lines = mealNeeds(ref, 2);
  // Spaghetti 320 g for 4 → 160 g for 2; pecorino and guanciale are not tracked.
  expect(lines.find((l) => l.key === "pasta")).toMatchObject({
    amount: 160,
    unit: "g",
    verified: true,
  });
  expect(lines.filter((l) => !l.verified).map((l) => l.reason)).toContain(
    "non tracciato in dispensa",
  );
  const state = {
    ...initialState,
    week: [
      {
        id: "c",
        date: isoDay(0),
        slot: "Cena" as const,
        recipe: ref,
        servings: 2,
      },
    ],
  };
  const cooked = cookMeal(state, "c");
  expect(cooked.foods.find((f) => f.id === "pasta")?.quantity).toBe(340);
  expect(cooked.week).toEqual([]);
  expect(parseState(JSON.stringify(state))).toEqual(state);
});

describe("Migrazione dei dati personali", () => {
  it("apre i salvataggi precedenti senza sostituire scorte e pasto", () => {
    const oldSave = {
      version: 1,
      foods: [
        {
          ...initialState.foods[0],
          id: "personal",
          name: "Carote",
          quantity: 9,
        },
      ],
      plan: {
        recipe: "frittata",
        when: "Domani a cena",
        servings: 1,
        consumed: false,
      },
    };
    const restored = parseState(JSON.stringify(oldSave));
    expect(restored.foods).toEqual(oldSave.foods);
    // The separate plan becomes a meal of the calendar.
    expect(restored.week).toEqual([
      {
        id: "migrated-plan",
        date: isoDay(1),
        slot: "Cena",
        recipe: "frittata",
        servings: 1,
      },
    ]);
    expect(restored.shopping).toEqual([]);
    expect(restored.favoriteIds).toEqual([]);
  });

  it("scarta voci nuove corrotte senza perdere i dati validi", () => {
    const item = {
      id: "buy-carrots",
      name: "Carote",
      note: "Per la cena",
      checked: true,
      sources: [
        { id: catalogMeals[0].id, title: catalogMeals[0].title, measure: "2" },
      ],
    };
    const saved = {
      ...initialState,
      foods: [{ ...initialState.foods[0], quantity: 17 }],
      favoriteIds: [
        catalogMeals[0].id,
        "unknown-recipe",
        null,
        catalogMeals[0].id,
      ],
      shopping: [
        item,
        null,
        { ...item, id: "broken", sources: [{}] },
        { ...item, id: "missing-name", name: " " },
      ],
    };
    const restored = parseState(JSON.stringify(saved));
    expect(restored.foods).toEqual(saved.foods);
    expect(restored.week).toEqual(saved.week);
    expect(restored.favoriteIds).toEqual([catalogMeals[0].id]);
    expect(restored.shopping).toEqual([item]);
    expect(parseState(JSON.stringify(restored))).toEqual(restored);
  });
});

it("rimuove un vecchio piano ritirato senza perdere scorte, spesa e storico", () => {
  const saved = {
    ...initialState,
    week: [],
    plan: {
      recipe: "mealdb:53064",
      when: "Stasera",
      servings: 1,
      consumed: false,
    },
  };
  const loaded = parseState(JSON.stringify(saved));
  expect(loaded.week).toEqual([]);
  expect(loaded.foods).toEqual(initialState.foods);
  expect(loaded.shopping).toEqual(initialState.shopping);
});

it("un piano già presente nel calendario non viene contato due volte", () => {
  const saved = {
    ...initialState,
    plan: { recipe: "riso", when: "Stasera", servings: 2, consumed: false },
  };
  // Tonight is already taken by the frittata of the calendar.
  expect(parseState(JSON.stringify(saved)).week).toEqual(initialState.week);
  const balance = weekBalance(initialState);
  expect(balance.find((b) => b.key === "zucchine")?.need).toBe(2);
});

describe("Conversioni delle quantità", () => {
  it("converte kg e g, l e ml, mai pezzi e grammi", () => {
    expect(convert(0.5, "kg", "g")).toBe(500);
    expect(convert(250, "ml", "l")).toBe(0.25);
    expect(convert(2, "pezzi", "g")).toBeNull();
    expect(formatAmount(1500, "g")).toBe("1,5 kg");
    expect(formatAmount(1, "pezzi")).toBe("1 pezzo");
    expect(formatAmount(1, "confezioni")).toBe("1 confezione");
    expect(formatAmount(160, "g")).toBe("160 g");
  });
  it("0,5 kg di riso vale 500 g per ricette, bilancio e consumo", () => {
    const foods = initialState.foods.map((f) =>
      f.id === "riso" ? { ...f, quantity: 0.5, unit: "kg" as const } : f,
    );
    expect(stockOf(foods, "riso")).toBe(500);
    expect(available(foods, "riso", 2)).toBe(true);
    const state = {
      ...initialState,
      foods,
      week: [
        {
          id: "r",
          date: isoDay(0),
          slot: "Cena" as const,
          recipe: "riso" as const,
          servings: 2,
        },
      ],
    };
    expect(weekBalance(state).find((b) => b.key === "riso")).toMatchObject({
      have: 500,
      need: 160,
      free: 340,
    });
    const cooked = cookMeal(state, "r");
    expect(cooked.foods.find((f) => f.id === "riso")).toMatchObject({
      quantity: 0.34,
      unit: "kg",
    });
  });
  it("legge le misure numeriche della fonte e scarta le altre", () => {
    expect(parseMeasure("320 g")).toEqual({ quantity: 320, unit: "g" });
    expect(parseMeasure("1,5 l")).toEqual({ quantity: 1.5, unit: "l" });
    expect(parseMeasure("6 medie")).toEqual({ quantity: 6, unit: "pezzi" });
    expect(parseMeasure("250 g pulita")).toEqual({ quantity: 250, unit: "g" });
    for (const m of [
      "q.b.",
      "3 spicchi",
      "50 g + q.b. per servire",
      "1 cucchiaio",
    ])
      expect(parseMeasure(m), m).toBeNull();
  });
});

it("B01 conserva la priorità manuale e ignora date impossibili", () => {
  const foods = [
    { ...initialState.foods[0], expires: "2026-12-20", priority: true },
    { ...initialState.foods[1], expires: "2026-11-16", priority: false },
  ];
  expect(useSoon(foods, new Date(2026, 10, 15))[0].id).toBe(foods[0].id);
  expect(daysUntil("2026-02-31")).toBeNull();
});
it("lo storico conta solo le scorte effettivamente sottratte", () => {
  const s = structuredClone(initialState);
  s.foods.push({
    ...s.foods[1],
    id: "uova-extra",
    priority: true,
    quantity: 6,
  });
  const result = consume(s);
  expect(result.foods.find((f) => f.id === "uova-extra")?.quantity).toBe(6);
  expect(result.cooked[0].priorityUsed).not.toContain("Uova");
  expect(consume(result).cooked).toHaveLength(1);
});
it("B02 confronta mancanti senza cambiare l'inventario", () => {
  const foods = initialState.foods.map((f) =>
    f.id === "uova" ? { ...f, quantity: 1 } : f,
  );
  const before = structuredClone(foods);
  const option = compareOptions(foods, 2).find((o) => o.id === "frittata")!;
  expect(option.ok).toBe(false);
  expect(option.items.find((i) => i.key === "uova")).toMatchObject({
    have: 1,
    need: 3,
  });
  expect(foods).toEqual(before);
});

describe("Ricettario ampliato e pasti della settimana", () => {
  const today = new Date();
  const meal = (
    recipe: RecipeId,
    offset: number,
    slot: "Pranzo" | "Cena" = "Cena",
  ) => ({
    id: `${recipe}-${offset}`,
    date: isoDay(offset),
    slot,
    recipe,
    servings: 2,
  });
  it("ogni preparazione usa solo ingredienti riconosciuti", () => {
    for (const id of Object.keys(recipes))
      for (const key of Object.keys(needs(id, 2)))
        expect(ingredients[key], `${id}: ${key}`).toBeDefined();
    expect(needs("caprese", 1)).toEqual({ pomodori: 2, mozzarella: 1 });
    expect(suggestions(initialState.foods, 1, 5)).toEqual(["caprese"]);
  });
  it("somma i pasti previsti e distingue mancanti e scorte libere", () => {
    const state = {
      ...initialState,
      week: [meal("pastaPomodoro", 1), meal("bowlPollo", 2)],
    };
    const balance = Object.fromEntries(
      weekBalance(state, today).map((b) => [b.key, b]),
    );
    expect(balance.pomodori).toMatchObject({ need: 4, have: 4, free: 0 });
    expect(balance.pollo).toMatchObject({ need: 300, missing: 300 });
    expect(balance.riso).toMatchObject({ need: 160, free: 90 });
    expect(balance.mozzarella).toMatchObject({ need: 0, free: 1, soon: true });
    expect(
      freeFoods(state, today).find((f) => f.id === "pomodori")?.quantity,
    ).toBe(0);
    expect(state.foods).toEqual(initialState.foods);
  });
  it("esclude i giorni passati e ordina le occasioni", () => {
    const week = [
      meal("caprese", 2),
      meal("riso", -1),
      meal("couscous", 2, "Pranzo"),
    ];
    expect(upcomingMeals(week, today).map((m) => m.recipe)).toEqual([
      "couscous",
      "caprese",
    ]);
  });
  it("cucinare un pasto della settimana aggiorna scorte e registro una volta", () => {
    const state = { ...initialState, week: [meal("pastaPomodoro", 1)] };
    const cooked = cookWeekMeal(state, "pastaPomodoro-1");
    expect(cooked.week).toEqual([]);
    expect(cooked.foods.find((f) => f.id === "pasta")?.quantity).toBe(340);
    expect(cooked.cooked[0].title).toBe("Pasta al pomodoro fresco");
    expect(cookWeekMeal(cooked, "pastaPomodoro-1")).toEqual(cooked);
    const blocked = { ...initialState, week: [meal("bowlPollo", 1)] };
    expect(cookWeekMeal(blocked, "bowlPollo-1")).toEqual(blocked);
  });
  it("conserva settimana ed esiti validi e scarta quelli corrotti", () => {
    const saved = {
      ...initialState,
      week: [
        meal("caprese", 1),
        { ...meal("caprese", 2), recipe: "inventata" },
        null,
      ],
      waste: [
        { date: isoDay(), name: "Yogurt", outcome: "buttato" },
        { date: isoDay(), name: "Pane", outcome: "regalato" },
      ],
    };
    const restored = parseState(JSON.stringify(saved));
    expect(restored.week).toEqual([meal("caprese", 1)]);
    expect(restored.waste).toEqual([saved.waste[0]]);
    expect(restored.foods).toEqual(initialState.foods);
  });
});

describe("Dalla spesa alla dispensa", () => {
  it("propone unità e posizione, mai la quantità", () => {
    expect(purchaseDefaults("Riso")).toEqual({ unit: "g", place: "Dispensa" });
    expect(purchaseDefaults("pollo")).toEqual({ unit: "g", place: "Frigo" });
    expect(purchaseDefaults("Yogurt")).toEqual({
      unit: "pezzi",
      place: "Frigo",
    });
  });
  it("porta più acquisti in dispensa e li toglie dalla lista insieme", () => {
    const item = (id: string, name: string) => ({
      id,
      name,
      note: "",
      checked: true,
      sources: [],
    });
    const state = {
      ...initialState,
      shopping: [item("a", "Pollo"), item("b", "Carote"), item("c", "Pane")],
    };
    let n = 0;
    const next = stockPurchases(
      state,
      [
        {
          itemId: "a",
          name: "Pollo",
          quantity: 300,
          unit: "g",
          place: "Frigo",
          expires: isoDay(2),
        },
        {
          itemId: "b",
          name: "Carote",
          quantity: 0,
          unit: "pezzi",
          place: "Frigo",
        },
        {
          itemId: "z",
          name: "Fantasma",
          quantity: 1,
          unit: "pezzi",
          place: "Frigo",
        },
      ],
      () => `new-${n++}`,
    );
    expect(next.shopping.map((i) => i.id)).toEqual(["b", "c"]);
    expect(next.foods.slice(initialState.foods.length)).toEqual([
      {
        id: "new-0",
        name: "Pollo",
        quantity: 300,
        unit: "g",
        place: "Frigo",
        priority: false,
        art: "chicken.webp",
        expires: isoDay(2),
      },
    ]);
    expect(next.foods.slice(0, initialState.foods.length)).toEqual(
      initialState.foods,
    );
    expect(stockPurchases(state, [], () => "x")).toBe(state);
  });
  it("gli scenari di prova sono salvataggi validi", () => {
    for (const build of [buildC6UsabilityScenario, buildUsabilityScenario]) {
      const data = build();
      expect(parseState(JSON.stringify(data))).toEqual(data);
    }
  });
  it("lo scenario C6 ha zucchine prioritarie in pezzi, cene di oggi/domani libere e un pasto con ingrediente mancante", () => {
    const c6 = buildC6UsabilityScenario();
    const soon = useSoon(c6.foods);
    expect(soon).toHaveLength(1);
    expect(soon[0].name).toBe("Zucchine");
    expect(soon[0].unit).toBe("pezzi");
    expect(soon[0].priority).toBe(true);
    // Tutte le scorte riconosciute hanno unità compatibili con il ricettario locale
    for (const f of c6.foods) {
      const key = canonical(f.name);
      if (key) expect(matching(f, key), f.name).toBe(true);
    }
    // Cena di oggi e di domani libere
    expect(c6.week.some((m) => m.date === isoDay(0) && m.slot === "Cena")).toBe(
      false,
    );
    expect(c6.week.some((m) => m.date === isoDay(1) && m.slot === "Cena")).toBe(
      false,
    );
    // Frittata di zucchine per 1 persona è fattibile entro 20 minuti
    expect(recipes.frittata.time).toBeLessThanOrEqual(20);
    expect(available(c6.foods, "frittata", 1)).toBe(true);
    // Un pasto separato ha un solo ingrediente mancante verificabile (Pollo)
    const missing = weekBalance(c6).filter((b) => b.missing > 0);
    expect(missing).toHaveLength(1);
    expect(missing[0].key).toBe("pollo");
    expect(c6.shopping).toEqual([]);
  });
});

describe("Icone degli alimenti", () => {
  it("alimenti diversi hanno icone di categoria proprie", () => {
    const cases: [string, string][] = [
      ["Olio extravergine di oliva", "oil.webp"],
      ["Manzo macinato", "minced-meat.webp"],
      ["Miele", "honey.webp"],
      ["Crème fraîche", "cream.webp"],
      ["Basilico", "herbs.webp"],
      ["Aceto di vino bianco", "vinegar.webp"],
      ["Brodo di pollo", "broth.webp"],
      ["Patate a pasta gialla", "potato.webp"],
      ["Melanzane", "eggplant.webp"],
      ["Uova", "eggs.webp"],
      ["Pomodori rossi", "tomato.webp"],
      ["Pomodori pelati", "peeled.webp"],
      ["Peperoncino secco", "chili-dry.webp"],
      ["Pepe nero", "spices.webp"],
      ["Guanciale", "cured-meat.webp"],
      ["Cous cous", "couscous.webp"],
    ];
    for (const [name, file] of cases) expect(artFor(name), name).toBe(file);
    expect(artFor("Qualcosa di nuovo")).toBe("basket.webp");
  });
});

describe("Quantità digitate dal telefono e icone dei piatti", () => {
  it("accetta virgola e decimali, rifiuta zero e testo", () => {
    expect(parseQuantity("0,25")).toBe(0.25);
    expect(parseQuantity(" 1.5 ")).toBe(1.5);
    expect(parseQuantity("250")).toBe(250);
    expect(parseQuantity(",5")).toBe(0.5);
    for (const bad of ["", "0", "-1", "abc", "1,2,3", "0,25x", "200000"])
      expect(parseQuantity(bad), bad).toBeNull();
  });
  it("ogni preparazione ha un'illustrazione coerente", () => {
    expect(dishArt("Caprese")).toBe("caprese.webp");
    expect(dishArt("Insalata di riso e tonno")).toBe("insalata-riso.webp");
    expect(dishArt("Spaghetti alla carbonara")).toBe("carbonara.webp");
    expect(dishArt("Pasta e ceci")).toBe("pasta-ceci.webp");
    expect(dishArt("Lasagne alla bolognese")).toBe("lasagne.webp");
    expect(dishArt("Risotto alla milanese")).toBe("milanese.webp");
    const titles = Object.values(recipes).map((r) => r.title);
    expect(new Set(titles.map(dishArt)).size).toBeGreaterThanOrEqual(6);
  });
});
