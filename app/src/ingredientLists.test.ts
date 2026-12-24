import { describe, expect, it } from "vitest";
import { localCommand, previewEdit } from "./commands";
import { artFor, initialState, mealInfo, type State } from "./domain";
import { ingredientHint, parseReply, type FridgyAction } from "./fridgy";
import { findRecipe, recipeRefs } from "./ingredientLists";

const empty: State = { ...initialState, foods: [], shopping: [] };
const apply = (state: State, action: FridgyAction | undefined) => {
  if (!action || action.type === "ricetta" || action.type === "settimana")
    throw Error("azione inattesa");
  return previewEdit(state, action).apply?.() ?? state;
};
const run = (text: string, state = empty) =>
  apply(state, localCommand(text)?.actions[0]);
const bought = (state: State) => state.shopping.map((i) => i.name);

describe("Ingredienti di una ricetta", () => {
  const carbonara = [
    "Spaghetti",
    "Guanciale",
    "Uova",
    "Pecorino romano",
    "Pepe nero",
  ];
  it.each([
    "Aggiungi alla lista spesa gli alimenti per preparare la carbonara",
    "Aggiungi alla lista della spesa gli ingredienti della carbonara",
    "Puoi aggiungere alla spesa tutto l'occorrente per fare una carbonara?",
    "Metti nella lista gli ingredienti necessari per la ricetta della pasta alla carbonara",
    "Aggiungi alla mia lista della spesa quello che serve per la carbonara per 4 persone",
    "Aggiungi la carbonara alla spesa",
  ])("«%s» aggiunge i singoli ingredienti", (text) => {
    expect(bought(run(text))).toEqual(carbonara);
  });
  it("adatta le dosi alle porzioni", () => {
    const measures = (text: string) =>
      run(text).shopping.map((i) => i.sources[0].measure);
    expect(
      measures("Aggiungi alla spesa gli ingredienti per la carbonara"),
    ).toEqual(["160 g", "75 g", "3", "25 g", "q.b."]);
    expect(
      measures(
        "Aggiungi alla spesa gli ingredienti per la carbonara per quattro",
      ),
    ).toEqual(["320 g", "150 g", "6", "50 g", "q.b."]);
  });
  it("somma le dosi di due ricette sulla stessa voce, senza doppioni", () => {
    const text = "Aggiungi alla spesa gli ingredienti per la carbonara";
    const first = run(text);
    const tiramisu = parseReply("[[spesa-ricetta:tiramisù:4|Uova=4]]")
      .actions[0];
    const both = apply(first, tiramisu);
    const eggs = both.shopping.filter((i) => i.name === "Uova");
    expect(eggs).toHaveLength(1);
    expect(eggs[0].sources.map((s) => [s.title, s.measure])).toEqual([
      ["Spaghetti alla carbonara", "3"],
      ["Tiramisù", "4"],
    ]);
    expect(run(text, first)).toBe(first);
  });
  it("unisce scorte in unità compatibili", () => {
    const milk = run("Aggiungi 1 l di latte in frigo");
    expect(run("Aggiungi 200 ml di latte in frigo", milk).foods).toMatchObject([
      { name: "Latte", quantity: 1.2, unit: "l" },
    ]);
  });
  it("salta solo ciò che la dispensa copre davvero", () => {
    const eggs = (quantity: number): State => ({
      ...empty,
      foods: [
        { ...initialState.foods.find((f) => f.name === "Uova")!, quantity },
      ],
    });
    const text = "Aggiungi alla spesa gli ingredienti per la carbonara";
    expect(bought(run(text, eggs(3)))).not.toContain("Uova");
    expect(bought(run(text, eggs(2)))).toContain("Uova");
  });
  it("funziona per ogni ricetta del ricettario, in spesa e in dispensa", () => {
    for (const ref of recipeRefs) {
      const { title } = mealInfo(ref);
      const list = run(`Aggiungi alla spesa gli ingredienti per ${title}`);
      expect(list.shopping.length, title).toBeGreaterThan(1);
      expect(
        list.shopping.some((i) => /ingredient|aliment/i.test(i.name)),
      ).toBe(false);
      const pantry = run(`Aggiungi in dispensa gli ingredienti per ${title}`);
      expect(pantry.foods.length, title).toBeGreaterThan(1);
      expect(pantry.foods.every((f) => f.quantity > 0)).toBe(true);
    }
  });
  it("non scambia un piatto diverso per uno noto", () => {
    expect(findRecipe("carbonara di zucchine")).toBeNull();
    expect(findRecipe("tiramisù")).toBeNull();
    expect(findRecipe("pasta")).toBeNull();
    const reply = localCommand(
      "Aggiungi alla spesa gli ingredienti per il tiramisù",
    );
    // No action: with a model configured, the request goes to the model.
    expect(reply?.actions).toEqual([]);
    expect(reply?.text).toContain("«tiramisù»");
  });
});

describe("Alimenti indicati singolarmente", () => {
  it("più alimenti in una frase, con e senza quantità", () => {
    const state = run("Aggiungi uova, 2 l di latte e caffè alla spesa");
    expect(bought(state)).toEqual(["Uova", "Latte", "Caffè"]);
    expect(state.shopping[1].sources[0].measure).toBe("2 l");
    expect(
      run("Aggiungi 2 mele, 0,5 l di latte e due etti di prosciutto in frigo")
        .foods,
    ).toMatchObject([
      { name: "Mele", quantity: 2, unit: "pezzi", place: "Frigo" },
      { name: "Latte", quantity: 0.5, unit: "l", place: "Frigo" },
      { name: "Prosciutto", quantity: 200, unit: "g", place: "Frigo" },
    ]);
  });
  it("conserva i nomi composti", () => {
    expect(bought(run("Aggiungi pecorino romano alla spesa"))).toEqual([
      "Pecorino romano",
    ]);
    expect(run("Aggiungi una mela in dispensa").foods[0]).toMatchObject({
      name: "Mela",
      quantity: 1,
    });
  });
  it("chiede la quantità che manca per la dispensa", () => {
    const reply = localCommand("Aggiungi 2 mele e latte in dispensa");
    expect(reply?.actions).toEqual([]);
    expect(reply?.text).toContain("Latte");
  });
  it("un gruppo non diventa mai un alimento", () => {
    for (const text of [
      "Aggiungi alla spesa le cose per la colazione",
      "Aggiungi alla spesa gli alimenti che mancano",
      "Aggiungi in dispensa 1 confezione di ingredienti per dolci",
    ])
      expect(localCommand(text)?.actions, text).toEqual([]);
    expect(artFor("Alimenti")).toBe("basket.webp");
    expect(artFor("Lime")).toBe("lemon.webp");
  });
});

describe("Liste proposte dal modello", () => {
  it("ricorda il formato solo quando si parla di ingredienti", () => {
    const hint = (text: string) => ingredientHint(text)[0]?.content ?? "";
    expect(hint("Cosa devo comprare per il ramen?")).toContain("spesa-ricetta");
    expect(hint("Ho comprato tutto per i pancake")).toContain(
      "dispensa-ricetta",
    );
    expect(hint("Cosa cucino stasera?")).toBe("");
  });
  it("una ricetta fuori dal ricettario diventa un elenco", () => {
    const { text, actions } = parseReply(
      "Dosi indicative.\n[[spesa-ricetta:Tiramisù:4|Mascarpone=500 g|Uova=4|Savoiardi=300 g|Caffè=q.b.]]",
    );
    expect(text).toBe("Dosi indicative.");
    expect(actions).toHaveLength(1);
    const state = apply(empty, actions[0]);
    expect(bought(state)).toEqual(["Mascarpone", "Uova", "Savoiardi", "Caffè"]);
    expect(state.shopping[0].sources[0]).toMatchObject({
      title: "Tiramisù",
      measure: "500 g",
    });
  });
  it("gli ingredienti già comprati entrano in dispensa con posizione e quantità", () => {
    const { actions } = parseReply(
      "[[dispensa-ricetta:Pancake:2|Farina=150 g|Latte=200 ml|Uova=1|Sale=q.b.]]",
    );
    expect(apply(empty, actions[0]).foods).toMatchObject([
      { name: "Farina", quantity: 150, unit: "g", place: "Dispensa" },
      { name: "Latte", quantity: 200, unit: "ml", place: "Frigo" },
      { name: "Uova", quantity: 1, unit: "pezzi", place: "Frigo" },
      { name: "Sale", quantity: 1, unit: "confezioni", place: "Dispensa" },
    ]);
  });
  it("non dice di aver già applicato una proposta", () => {
    expect(
      parseReply("Ti ho aggiunto il latte.\n[[spesa:Latte]]").text,
    ).toMatch(/^Ecco la mia proposta/);
    expect(
      apply(
        empty,
        parseReply("[[spesa-ricetta:Torta:2|Cacao=quanto basta]]").actions[0],
      ).shopping[0].sources[0].measure,
    ).toBe("q.b.");
  });
  it("una ricetta nota usa le dosi del ricettario", () => {
    const { actions } = parseReply("[[spesa-ricetta:it-carbonara:2]]");
    expect(bought(apply(empty, actions[0]))).toHaveLength(5);
  });
  it("più alimenti sono una sola conferma; le voci generiche sono scartate", () => {
    const { actions } = parseReply(
      "[[spesa:Latte]][[spesa:Pane]][[spesa:Ingredienti per la carbonara]][[dispensa:Farina:1:kg:Dispensa]][[dispensa:Burro:250:g:Frigo]]",
    );
    expect(actions.map((a) => a.type)).toEqual([
      "spesa-lista",
      "dispensa-lista",
    ]);
    expect(bought(apply(empty, actions[0]))).toEqual(["Latte", "Pane"]);
    expect(apply(empty, actions[1]).foods).toHaveLength(2);
  });
});
