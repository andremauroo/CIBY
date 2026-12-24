import { localCommand, previewEdit, type EditDetails } from "./commands";
import { useTheme, type Theme } from "./theme";
import ShoppingList from "./ShoppingList";
import { addShoppingIngredients, type ShoppingItem } from "./shopping";
import { catalogMeals } from "./catalog";
import RecipeCatalog from "./RecipeCatalog";
import CompareMeals, { type Focus } from "./CompareMeals";
import Onboarding from "./Onboarding";
import WeekPlan from "./WeekPlan";
import StockAll from "./StockAll";
import FridgySetup from "./FridgySetup";
import {
  askFridgy,
  FridgyError,
  loadFridgySettings,
  loadLocalFridgy,
  loadChat,
  saveChat,
  providers,
  saveFridgySettings,
  type ChatTurn,
  type FridgyAction,
  type FridgySettings,
} from "./fridgy";
import { asset, Button, Modal, FoodImage, ExpiryChip } from "./components";
import { CookSummary, ImpactSummary, MealNeedsList } from "./MealParts";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  initialState,
  parseState,
  canonical,
  matching,
  recipes,
  suggestions,
  available,
  needs,
  artFor,
  useSoon,
  compareOptions,
  cookMeal,
  catalogMealFor,
  dayLabel,
  isLocalRecipe,
  mealInfo,
  mealNeeds,
  nextMeal,
  occasionLabel,
  planImpact,
  stockPurchases,
  dishArt,
  parseQuantity,
  purchaseDefaults,
  formatAmount,
  freeFoods,
  isoDay,
  upcomingMeals,
  weekId,
  daysUntil,
  expiryLabel,
  type State,
  type Food,
  type RecipeId,
  type MealSlot,
  type RecipeRef,
} from "./domain";
const icons = {
  Oggi: "c2520.svg",
  Dispensa: "aa8ab.svg",
  Pasti: "3e441.svg",
  Fridgy: "76b0b.svg",
};
type Tab = keyof typeof icons;
type Message = {
  role: "bot" | "user";
  text: string;
  /** Written by the language model (otherwise by the rule-based demo). */
  ai?: boolean;
  /** Proposals the person may confirm. Nothing is applied automatically. */
  actions?: (FridgyAction & { receipt?: string; saved?: EditDetails })[];
};
const aiGreeting =
  "Ciao! Vedo dispensa, pasti e lista della spesa. Dimmi cosa ti serve: un’idea per stasera, un cambio di programma, cosa usare per primo.";
export default function App() {
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem("ciby-name") || "Emanuele";
    } catch {
      return "Emanuele";
    }
  });
  const [draftName, setDraftName] = useState(name);
  const [theme, setTheme] = useTheme();
  const [aiFailure, setAiFailure] = useState<{
    text: string;
    base: Message[];
  } | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogInitialId, setCatalogInitialId] = useState<string | null>(null);
  const [catalogQuery, setCatalogQuery] = useState("");
  /** Occasion chosen in the week, when the person picks from the catalog. */
  const [catalogTarget, setCatalogTarget] = useState<{
    date: string;
    slot: MealSlot;
  } | null>(null);
  /** Search and filter of the recipe book, kept when coming back to it. */
  const [catalogMemory, setCatalogMemory] = useState({
    query: "",
    filter: "Tutte",
  });
  function openCatalog(id: string | null = null, query?: string) {
    setCatalogInitialId(id);
    setCatalogQuery(query ?? catalogMemory.query);
    if (query !== undefined) {
      setCatalogMemory({ filter: "Tutte", query });
      setTimeLimit(30);
    }
    setCatalogOpen(true);
  }
  const [compareOpen, setCompareOpen] = useState(false);
  /** T1 → T2: the food the person started from and the time available. */
  const [compareFocus, setCompareFocus] = useState<Focus>(null);
  const [timeLimit, setTimeLimit] = useState(30);
  const [weekDay, setWeekDay] = useState<string | undefined>(undefined);
  const [fridgy, setFridgy] = useState<FridgySettings | null>(() =>
    loadFridgySettings(),
  );
  const [fridgyFromFile, setFridgyFromFile] = useState(false);
  const [fridgySetup, setFridgySetup] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [savedChat] = useState(() => loadChat<Message>());
  const [doneActions, setDoneActions] = useState<string[]>(
    savedChat?.done || [],
  );
  const [mealsView, setMealsView] = useState<"next" | "week">("next");
  const [weekPick, setWeekPick] = useState<{
    date: string;
    slot: MealSlot;
  } | null>(null);
  const [showIntro, setShowIntro] = useState(false);
  const [state, setState] = useState<State>(() => {
    try {
      return parseState(localStorage.getItem("ciby-v1"));
    } catch {
      return structuredClone(initialState);
    }
  });
  const [pantryView, setPantryView] = useState<"stock" | "shopping">("stock");
  const [purchase, setPurchase] = useState<ShoppingItem | null>(null);
  const [stockAll, setStockAll] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [tab, setTab] = useState<Tab>("Oggi");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Tutto");
  const [edit, setEdit] = useState<Food | null | undefined>();
  const [detail, setDetail] = useState<RecipeId | null>(null);
  const [detailServingsOverride, setDetailServingsOverride] = useState<
    number | null
  >(null);
  const [resetChatOpen, setResetChatOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [removeConfirm, setRemoveConfirm] = useState(false);
  const [formError, setFormError] = useState<{
    field: "name" | "quantity";
    text: string;
  } | null>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const quantityField = useRef<HTMLInputElement>(null);
  const unitField = useRef<HTMLSelectElement>(null);
  const placeField = useRef<HTMLSelectElement>(null);
  useEffect(() => setFormError(null), [edit]);
  const [notice, setNotice] = useState("");
  const [moveTo, setMoveTo] = useState("");
  const [moveServings, setMoveServings] = useState<number | null>(null);
  const [consumeConfirm, setConsumeConfirm] = useState(false);
  /** One step back for frequent operations, offered in the toast. */
  const [undo, setUndo] = useState<{
    state: State;
    label: string;
    actionKey?: string;
  } | null>(null);
  const [messages, setMessages] = useState<Message[]>(
    () =>
      savedChat?.messages || [
        {
          role: "bot",
          text: "Ciao! Posso suggerirti una ricetta o aggiornare dispensa, spesa e pasti. Prova a scrivere “Aggiungi 2 mele in dispensa”.",
        },
      ],
  );
  useEffect(() => {
    saveChat(messages, doneActions);
  }, [messages, doneActions]);
  // Development: the personal key file replaces pasting the key every session.
  // Automated tests never read it.
  useEffect(() => {
    if (!import.meta.env.DEV || navigator.webdriver) return;
    let active = true;
    void loadLocalFridgy(loadFridgySettings()).then((settings) => {
      if (!active || !settings) return;
      saveFridgySettings(settings);
      setFridgy(settings);
      setFridgyFromFile(true);
      setMessages((current) =>
        current.length === 1 && !current[0].ai
          ? [{ role: "bot", ai: true, text: aiGreeting }]
          : current,
      );
    });
    return () => {
      active = false;
    };
  }, []);
  const [draft, setDraft] = useState("");
  const [chatServings, setChatServings] = useState(2);
  const [chatTime, setChatTime] = useState(20);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [showIdeas, setShowIdeas] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    try {
      localStorage.setItem("ciby-v1", JSON.stringify(state));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [state]);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }, [tab]);
  useEffect(() => {
    if (messages.length > 1)
      log.current?.lastElementChild?.scrollIntoView({
        block: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [messages]);
  useEffect(() => {
    if (!notice) {
      setUndo(null);
      return;
    }
    const timer = setTimeout(() => setNotice(""), undo ? 8000 : 5000);
    return () => clearTimeout(timer);
  }, [notice, undo]);
  /**
   * Apply a change that can be undone from the toast. Returns false when
   * nothing changed (for example, a meal that cannot be cooked yet).
   */
  function change(update: (s: State) => State, message: string) {
    const previous = state;
    const next = update(previous);
    if (next === previous) return false;
    setState(next);
    setUndo({ state: previous, label: message });
    setNotice(message);
    return true;
  }
  function undoLast() {
    if (!undo) return;
    if (undo.actionKey)
      setDoneActions((list) => list.filter((k) => k !== undo.actionKey));
    setState(undo.state);
    setUndo(null);
    setNotice("Operazione annullata.");
  }
  const inStock = state.foods.filter((f) => f.quantity > 0);
  const soon = useSoon(state.foods);
  const focus = soon[0] || inStock[0];
  const focusExpiry = focus ? expiryLabel(focus.expires) : null;
  const today = new Date();
  const weekAgo = new Date(today.getTime() - 6 * 86400000);
  const cookedWeek = state.cooked.filter(
    (c) =>
      (daysUntil(c.date, weekAgo) ?? -1) >= 0 &&
      (daysUntil(c.date, today) ?? 1) <= 0,
  );
  const rescued = new Set(cookedWeek.flatMap((c) => c.priorityUsed));
  const wasteWeek = state.waste.filter(
    (w) =>
      (daysUntil(w.date, weekAgo) ?? -1) >= 0 &&
      (daysUntil(w.date, today) ?? 1) <= 0,
  );
  const thrown = wasteWeek.filter((w) => w.outcome === "buttato");
  const nextMeals = upcomingMeals(state.week);
  function openWeek() {
    setMealsView("week");
    go("Pasti");
  }
  /** Quick update without opening the form; reaching zero counts as finished. */
  function takeOne(food: Food) {
    const left = Math.max(0, Math.round((food.quantity - 1) * 10) / 10);
    change(
      (s) => ({
        ...s,
        foods: s.foods.map((f) =>
          f.id === food.id ? { ...f, quantity: left } : f,
        ),
        waste:
          left === 0
            ? [
                ...s.waste,
                { date: isoDay(), name: food.name, outcome: "finito" as const },
              ].slice(-100)
            : s.waste,
      }),
      left === 0
        ? `${food.name} finito: tolto dalle scorte.`
        : `${food.name}: ne restano ${left} ${food.unit}.`,
    );
  }
  function removeFood(food: Food, outcome: "finito" | "buttato") {
    change(
      (s) => ({
        ...s,
        foods: s.foods.filter((f) => f.id !== food.id),
        waste: [...s.waste, { date: isoDay(), name: food.name, outcome }].slice(
          -100,
        ),
      }),
      outcome === "buttato"
        ? `${food.name} rimosso e segnato come buttato.`
        : `${food.name} rimosso: finito.`,
    );
    setEdit(undefined);
  }
  const dateLabel = today.toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const next = nextMeal(state);
  const nextInfo = next ? mealInfo(next.recipe) : null;
  const importedMeal = next ? catalogMealFor(next.recipe) : null;
  const nextToConfirm = next
    ? mealNeeds(next.recipe, next.servings).filter((l) => !l.verified && l.key)
        .length
    : 0;
  /** Occasions of the next 7 days, optionally ignoring one meal (when moving it). */
  function occasions(ignore?: string) {
    return Array.from({ length: 7 }, (_, i) => isoDay(i)).flatMap((date) =>
      (["Pranzo", "Cena"] as MealSlot[]).map((slot) => ({
        date,
        slot,
        value: `${date}|${slot}`,
        label: occasionLabel({ date, slot }),
        taken:
          upcomingMeals(state.week).find(
            (m) => m.id !== ignore && m.date === date && m.slot === slot,
          ) || null,
      })),
    );
  }
  /** Put a recipe on an occasion; whatever was there is replaced. */
  function planMeal(
    recipe: RecipeRef,
    date: string,
    slot: MealSlot,
    servings: number,
    message = `${mealInfo(recipe).title} in programma: ${occasionLabel({ date, slot }).toLowerCase()}. Scorte invariate.`,
  ) {
    return change(
      (s) => ({
        ...s,
        week: [
          ...s.week.filter((m) => !(m.date === date && m.slot === slot)),
          { id: weekId(), date, slot, recipe, servings },
        ],
      }),
      message,
    );
  }
  /** Change the recipe of the next meal, keeping its occasion. */
  /** Pure version, used both to apply and to preview a change (T3). */
  function withNextReplaced(s: State, recipe: RecipeRef, servings: number) {
    if (!next)
      return {
        ...s,
        week: [
          ...s.week.filter((m) => !(m.date === isoDay(0) && m.slot === "Cena")),
          {
            id: weekId(),
            date: isoDay(0),
            slot: "Cena" as MealSlot,
            recipe,
            servings,
          },
        ],
      };
    return {
      ...s,
      week: s.week.map((m) =>
        m.id === next.id ? { ...m, recipe, servings } : m,
      ),
    };
  }
  function replaceNext(recipe: RecipeRef, servings: number) {
    if (!next) return planMeal(recipe, isoDay(0), "Cena", servings);
    return change(
      (s) => withNextReplaced(s, recipe, servings),
      `${mealInfo(recipe).title}: ${occasionLabel(next).toLowerCase()}. Scorte invariate.`,
    );
  }
  function withMealMoved(
    s: State,
    id: string,
    date: string,
    slot: MealSlot,
    servings?: number,
  ): State {
    return {
      ...s,
      week: s.week
        .filter((m) => m.id === id || !(m.date === date && m.slot === slot))
        .map((m) =>
          m.id === id
            ? { ...m, date, slot, servings: servings ?? m.servings }
            : m,
        ),
    };
  }
  function moveMeal(
    id: string,
    date: string,
    slot: MealSlot,
    servings?: number,
  ) {
    return change(
      (s) => withMealMoved(s, id, date, slot, servings),
      `Pasto spostato: ${occasionLabel({ date, slot }).toLowerCase()}. Gli ingredienti restano disponibili.`,
    );
  }
  function openRecipe(recipe: RecipeRef, servings?: number) {
    if (isLocalRecipe(recipe)) {
      if (servings) setChatServings(servings);
      setDetailServingsOverride(servings ?? null);
      setDetail(recipe);
    } else {
      const meal = catalogMealFor(recipe);
      if (meal) openCatalog(meal.id);
    }
  }
  const ideas = suggestions(state.foods, chatServings, chatTime, excluded);
  const go = (next: Tab) => {
    setTab(next);
    setNotice("");
  };
  function openShopping() {
    setCatalogOpen(false);
    setPantryView("shopping");
    go("Dispensa");
  }
  function startIdeas() {
    if (fridgy) {
      setShowIdeas(false);
      setDoneActions([]);
      go("Fridgy");
      void send("Cosa posso preparare con quello che ho?", []);
      return;
    }
    setDoneActions([]);
    setChatServings(2);
    setChatTime(20);
    setExcluded([]);
    setMessages([
      {
        role: "bot",
        text: `Vedo le scorte che hai indicato: ${inStock.map((f) => `${f.name.toLowerCase()} (${formatAmount(f.quantity, f.unit)})`).join(", ") || "nessun alimento"}. Vuoi partire da un pasto per due in 20 minuti? Puoi cambiare persone, tempo o ingredienti.`,
      },
    ]);
    setShowIdeas(true);
    go("Fridgy");
  }
  /** The original rule-based demo: used without a key and as a fallback. */
  function ruleReply(value: string) {
    const lower = value.toLowerCase();
    let people = chatServings,
      time = chatTime,
      ex = [...excluded];
    if (/solo per me|una persona|in uno|per uno/.test(lower)) people = 1;
    else if (/in due|per due|2 persone/.test(lower)) people = 2;
    const minutes = lower.match(/(\d+)\s*(?:minuti|min)/);
    if (minutes) time = Math.min(180, Math.max(1, Number(minutes[1])));
    for (const key of ["uova", "zucchine", "riso", "pomodori"]) {
      if (
        new RegExp(
          "(?:non ho|senza|mancano)\\s+(?:le |il |i |delle |del )?" +
            key +
            "|" +
            key +
            "\\s+(?:finite|finiti)",
        ).test(lower) &&
        !ex.includes(key)
      )
        ex.push(key);
    }
    setChatServings(people);
    setChatTime(time);
    setExcluded(ex);
    let response: string;
    let offer = false;
    if (/annulla|basta|stop/.test(lower))
      response =
        "Va bene. Non ho modificato pasti o scorte. Puoi ripartire quando vuoi.";
    else if (/mangio fuori|non ceno|sposta|rinvia/.test(lower))
      response =
        "Puoi rivedere il pasto dalla sezione Pasti. Prima della conferma vedrai cosa cambia: le scorte restano disponibili.";
    else if (/sicuro|scadut|muffa|dieta|calorie|allerg/.test(lower))
      response =
        "Non posso verificare la sicurezza di un alimento o definire una dieta. Posso aiutarti a scegliere una preparazione con altri ingredienti; per esigenze cliniche rivolgiti a un professionista.";
    else if (
      /uova|zucchin|riso|pomodor|cena|pranzo|pasto|ricett|minut|per due|in due|persona|solo per me|idea|sì|si|20 min/.test(
        lower,
      )
    ) {
      offer = true;
      response = suggestions(state.foods, people, time, ex).length
        ? `Per ${people === 1 ? "una persona" : "due persone"}, con ${time} minuti, queste sono le preparazioni compatibili con le quantità indicate. Olio e sale sono da verificare. ${ex.length ? "Escludo " + ex.join(", ") + " da questa conversazione; non ho cambiato la dispensa." : ""}`
        : "Non trovo una preparazione compatibile nel ricettario. Puoi aumentare il tempo, cambiare porzioni o aggiornare le scorte.";
    } else
      response =
        "Posso aiutarti con ingredienti, pasti e cambi di programma. Vuoi un’idea con quello che hai? Prova «per due, 20 minuti» oppure «senza uova».";
    return { response, offer };
  }
  async function send(value: string, base: Message[] = messages) {
    const text = value.trim();
    if (!text || thinking) return;
    setDraft("");
    setAiFailure(null);
    const command = localCommand(text);
    if (command && (!fridgy || command.actions.length)) {
      setMessages([
        ...base,
        { role: "user", text },
        { role: "bot", ...command },
      ]);
      setShowIdeas(false);
      return;
    }
    if (!fridgy) {
      const { response, offer } = ruleReply(text);
      setMessages([
        ...base,
        { role: "user", text },
        { role: "bot", text: response },
      ]);
      setShowIdeas(offer);
      return;
    }
    const history: Message[] = [...base, { role: "user", text }];
    setMessages(history);
    setShowIdeas(false);
    setThinking(true);
    try {
      const turns: ChatTurn[] = history.map((m) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.text,
      }));
      // Providers expect the conversation to open with the person.
      while (turns[0]?.role === "assistant") turns.shift();
      const reply = await askFridgy(fridgy, state, turns);
      setMessages([
        ...history,
        { role: "bot", ai: true, text: reply.text, actions: reply.actions },
      ]);
    } catch (error) {
      setAiFailure({ text, base });
      // Recover with the demo, and say so: the person is never left waiting.
      const { response, offer } = command
        ? { response: command.text, offer: false }
        : ruleReply(text);
      setMessages([
        ...history,
        {
          role: "bot",
          text: `${
            error instanceof FridgyError
              ? error.message
              : "Il modello AI non è disponibile in questo momento."
          } Intanto rispondo in modalità locale.\n\n${response}`,
        },
      ]);
      setShowIdeas(offer);
    } finally {
      setThinking(false);
    }
  }
  const actionKey = (index: number, n: number) => `${index}-${n}`;
  function proposal(action: FridgyAction): {
    label: string;
    available: boolean;
    details?: EditDetails;
  } {
    if (action.type === "ricetta")
      return {
        label: `Apri ${mealInfo(action.id).title} · ${action.servings === 1 ? "1 persona" : "2 persone"}`,
        available: true,
      };
    if (action.type === "settimana") {
      const old = state.week.find(
        (m) => m.slot === action.slot && m.date === action.date,
      );
      return {
        label: `Programma ${mealInfo(action.id).title} · ${occasionLabel(action).toLowerCase()} · ${action.servings === 1 ? "1 persona" : "2 persone"}${old ? " · sostituisce " + mealInfo(old.recipe).title : ""}`,
        available: action.date >= isoDay(),
      };
    }
    const edit = previewEdit(state, action);
    return {
      label: edit.label,
      available: !!edit.apply,
      details: edit.details,
    };
  }
  function runAction(action: FridgyAction, key: string) {
    if (action.type === "ricetta") {
      openRecipe(action.id, action.servings);
      return;
    }
    const { label, available, details } = proposal(action);
    if (!available) return;
    const done =
      action.type === "settimana"
        ? planMeal(action.id, action.date, action.slot, action.servings)
        : change(
            (s) => previewEdit(s, action).apply?.() ?? s,
            "Modifica salvata.",
          );
    if (done) {
      if (action.type.startsWith("dispensa")) {
        setQuery("");
        setFilter("Tutto");
      }
      setUndo((prev) => prev && { ...prev, actionKey: key });
      setDoneActions((list) => [...list, key]);
      setMessages((list) =>
        list.map((m, i) =>
          m.actions
            ? {
                ...m,
                actions: m.actions.map((a, n) =>
                  actionKey(i, n) === key
                    ? { ...a, receipt: label, saved: details }
                    : a,
                ),
              }
            : m,
        ),
      );
    }
  }
  function saveFood(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name")).trim();
    const quantity = parseQuantity(String(data.get("quantity") || ""));
    // Inline messages: a native bubble would end up under the phone keyboard.
    if (!name) {
      setFormError({ field: "name", text: "Scrivi il nome dell’alimento." });
      nameField.current?.focus();
      return;
    }
    if (quantity === null) {
      setFormError({
        field: "quantity",
        text: "Indica una quantità maggiore di zero, per esempio 2 oppure 0,5.",
      });
      quantityField.current?.focus();
      return;
    }
    setFormError(null);
    const id =
      edit?.id ||
      (globalThis.crypto?.randomUUID?.() ??
        `food-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const food: Food = {
      id,
      name,
      quantity,
      unit: data.get("unit") as Food["unit"],
      place: data.get("place") as Food["place"],
      priority: data.get("priority") === "on",
      art: artFor(name),
    };
    const expires = String(data.get("expires") || "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(expires)) food.expires = expires;
    change(
      (s) => ({
        ...s,
        foods: edit
          ? s.foods.map((f) => (f.id === id ? food : f))
          : [...s.foods, food],
        shopping: purchase
          ? s.shopping.filter((item) => item.id !== purchase.id)
          : s.shopping,
      }),
      purchase
        ? "Acquisto aggiunto alla dispensa e rimosso dalla lista."
        : edit
          ? `${name} aggiornato.`
          : `${name} aggiunto alla dispensa.`,
    );
    if (
      !edit ||
      !name.toLowerCase().includes(query.trim().toLowerCase()) ||
      (filter !== "Tutto" && filter !== food.place)
    ) {
      setQuery("");
      setFilter("Tutto");
    }
    setEdit(undefined);
    setPurchase(null);
  }
  function mealCard() {
    return next && nextInfo ? (
      <div className="meal-card">
        <FoodImage
          file={dishArt(nextInfo.title)}
          size={tab === "Pasti" ? 64 : 72}
        />
        <div>
          <small>
            {occasionLabel(next)} ·{" "}
            {next.servings === 1 ? "1 persona" : "2 persone"}
          </small>
          <h3>{nextInfo.title}</h3>
          <small>
            {nextInfo.time === null
              ? "Tempo non disponibile"
              : `${nextInfo.time} min`}{" "}
            · {nextInfo.effort}
          </small>
          <p className="green small">
            {available(state.foods, next.recipe, next.servings)
              ? nextToConfirm
                ? "Quantità verificate disponibili"
                : "Ingredienti ancora disponibili"
              : "Ingredienti mancanti: scegli o adatta il pasto"}
          </p>
          {nextToConfirm > 0 && (
            <p className="warning small">
              {nextToConfirm === 1
                ? "1 quantità della fonte da confermare"
                : `${nextToConfirm} quantità della fonte da confermare`}
            </p>
          )}
        </div>
      </div>
    ) : (
      <div className="card">
        <h3>Il prossimo pasto è da scegliere.</h3>
        <p>Parti dagli ingredienti nella tua dispensa.</p>
      </div>
    );
  }
  return (
    <div className="desktop-layout">
      <div className="app-shell">
        <a className="skip" href="#main">
          Vai al contenuto
        </a>
        <header className="app-header">
          {tab === "Fridgy" ? (
            <div className="assistant-title">
              <span className="assistant-avatar">
                <img src={asset("76b0b.svg")} alt="" />
              </span>
              <div>
                <strong>Fridgy</strong>
                <small>
                  Assistente di CIBY ·{" "}
                  {fridgy
                    ? aiFailure
                      ? "AI non disponibile"
                      : "AI attiva"
                    : "Modalità locale"}
                </small>
              </div>
            </div>
          ) : (
            <span className="wordmark">
              ciby<span>.</span>
            </span>
          )}
          <button
            className="profile"
            aria-label="Profilo e impostazioni"
            onClick={() => {
              setDraftName(name);
              setShowSettings(true);
            }}
          >
            {name.slice(0, 1).toUpperCase()}
          </button>
        </header>
        {storageError && (
          <p className="storage-warning" role="alert">
            Il browser non consente il salvataggio. Le modifiche resteranno solo
            in questa sessione.
          </p>
        )}
        <main
          id="main"
          className={
            tab === "Fridgy" ? "chat-main" : tab === "Oggi" ? "today" : ""
          }
        >
          {tab === "Oggi" && (
            <>
              <div className="day-column">
                <div className="today-lead">
                  <div className="intro">
                    <small className="today-date">{dateLabel}</small>
                    <h1 ref={heading} tabIndex={-1} className="home-title">
                      Cosa c’è di buono?
                    </h1>
                  </div>
                  {focus && (
                    <section className="ingredient-hero">
                      <img
                        className="harvest"
                        alt=""
                        src={asset(
                          canonical(focus.name) === "zucchine"
                            ? "zucchine.webp"
                            : artFor(focus.name),
                        )}
                      />
                      <div className="ingredient-copy">
                        <small>
                          {focus.priority ? "In primo piano" : "In dispensa"}
                        </small>
                        <h2>{focus.name}</h2>
                        <p>
                          {formatAmount(focus.quantity, focus.unit)}
                          {focusExpiry && (
                            <> · {focusExpiry.text.toLowerCase()}</>
                          )}
                        </p>
                        <button
                          className="button"
                          aria-label={`Ricette con ${focus.name}`}
                          onClick={() => openCatalog(null, focus.name)}
                        >
                          Vedi ricette <span aria-hidden="true">→</span>
                        </button>
                      </div>
                    </section>
                  )}
                  {soon.length > 1 && (
                    <section className="use-next">
                      <h2>Da usare presto</h2>
                      {soon.slice(1).map((f) => (
                        <button
                          key={f.id}
                          onClick={() => openCatalog(null, f.name)}
                          aria-label={`Ricette con ${f.name}`}
                        >
                          <FoodImage file={artFor(f.name)} size={40} />
                          <span>
                            <strong>{f.name}</strong>
                            <small>{formatAmount(f.quantity, f.unit)}</small>
                          </span>
                          {f.expires ? (
                            <ExpiryChip expires={f.expires} />
                          ) : (
                            <small>Scelto da te</small>
                          )}
                          <span aria-hidden="true">›</span>
                        </button>
                      ))}
                    </section>
                  )}
                  {!focus && (
                    <section className="card">
                      <h2>Partiamo dalla dispensa.</h2>
                      <p>Aggiungi un alimento per trovare una prima idea.</p>
                      <Button
                        onClick={() => {
                          go("Dispensa");
                          setEdit(null);
                        }}
                      >
                        Aggiungi alimento
                      </Button>
                    </section>
                  )}
                </div>
                <section className="impact-card" aria-labelledby="impact-title">
                  <div>
                    <h2 id="impact-title">Ultimi 7 giorni</h2>
                    <small>In base ai pasti che hai confermato</small>
                  </div>
                  <div className="impact-stats">
                    <div>
                      <strong>{cookedWeek.length}</strong>
                      <small>
                        {cookedWeek.length === 1
                          ? "pasto cucinato"
                          : "pasti cucinati"}
                      </small>
                    </div>
                    <div>
                      <strong>{rescued.size}</strong>
                      <small>
                        {rescued.size === 1
                          ? "alimento prioritario usato"
                          : "alimenti prioritari usati"}
                      </small>
                    </div>
                  </div>
                  {wasteWeek.length > 0 && (
                    <p className="impact-waste">
                      Finiti · {wasteWeek.length - thrown.length} · Buttati ·{" "}
                      {thrown.length}
                      {thrown.length
                        ? ` (${thrown.map((w) => w.name.toLowerCase()).join(", ")})`
                        : ""}
                    </p>
                  )}
                  {cookedWeek.length > 0 && (
                    <p className="impact-last">
                      Ultimo: {cookedWeek[cookedWeek.length - 1].title}
                      {rescued.size ? ` · ${[...rescued].join(", ")}` : ""}
                    </p>
                  )}
                </section>
              </div>
              <div className="day-column">
                <div className="today-plan">
                  <div className="section-heading">
                    <h2>Il tuo prossimo pasto</h2>
                    {next && <small>Dal calendario</small>}
                  </div>
                  {mealCard()}
                  {next && (
                    <>
                      <Button secondary onClick={() => openRecipe(next.recipe)}>
                        Vedi preparazione
                      </Button>
                      <div className="button-pair">
                        <Button secondary onClick={() => go("Pasti")}>
                          Cambia programma
                        </Button>
                        <Button
                          secondary
                          onClick={() => {
                            setCompareFocus(null);
                            setCompareOpen(true);
                          }}
                        >
                          Confronta opzioni
                        </Button>
                      </div>
                    </>
                  )}
                </div>
                <div className="today-links">
                  <div className="button-pair">
                    <Button secondary onClick={startIdeas}>
                      Trova un’idea
                    </Button>
                    <Button secondary onClick={() => openCatalog()}>
                      Esplora il ricettario
                    </Button>
                  </div>
                  <button className="shopping-shortcut" onClick={openWeek}>
                    <FoodImage
                      file={
                        nextMeals.length
                          ? dishArt(mealInfo(nextMeals[0].recipe).title)
                          : "salad.webp"
                      }
                    />
                    <span>
                      <strong>I pasti della settimana</strong>
                      <small>
                        {nextMeals.length
                          ? `${nextMeals.length === 1 ? "1 pasto" : `${nextMeals.length} pasti`} in programma · prossimo: ${occasionLabel(nextMeals[0]).toLowerCase()}`
                          : "Dai un’occasione concreta alle scorte"}
                      </small>
                    </span>
                    <span aria-hidden="true">›</span>
                  </button>
                  <button className="shopping-shortcut" onClick={openShopping}>
                    <FoodImage file="spesa.webp" />
                    <span>
                      <strong>La tua lista della spesa</strong>
                      <small>
                        {state.shopping.filter((item) => !item.checked).length}{" "}
                        da prendere ·{" "}
                        {state.shopping.filter((item) => item.checked).length}{" "}
                        acquistati
                      </small>
                    </span>
                    <span aria-hidden="true">›</span>
                  </button>
                </div>
              </div>
            </>
          )}
          {tab === "Dispensa" && (
            <>
              <div className="intro">
                <h1 ref={heading} tabIndex={-1}>
                  La tua dispensa
                </h1>
                <p>
                  {inStock.length === 1
                    ? "1 alimento"
                    : inStock.length + " alimenti"}{" "}
                  · {soon.length} da usare presto
                </p>
              </div>
              <div className="pantry-switch" aria-label="Scorte e acquisti">
                <button
                  aria-pressed={pantryView === "stock"}
                  onClick={() => setPantryView("stock")}
                >
                  Scorte
                </button>
                <button
                  aria-pressed={pantryView === "shopping"}
                  onClick={() => setPantryView("shopping")}
                >
                  Spesa{" "}
                  <span>
                    {state.shopping.filter((item) => !item.checked).length}
                  </span>
                </button>
              </div>
              {pantryView === "shopping" ? (
                <ShoppingList
                  foods={state.foods}
                  items={state.shopping}
                  onChange={(shopping) => setState((s) => ({ ...s, shopping }))}
                  onExplore={() => openCatalog()}
                  onStockAll={() => setStockAll(true)}
                  onRemove={(item) =>
                    change(
                      (s) => ({
                        ...s,
                        shopping: s.shopping.filter((i) => i.id !== item.id),
                      }),
                      `${item.name} rimosso dalla lista. Scorte invariate.`,
                    )
                  }
                  onStock={(item) => {
                    setPurchase(item);
                    setRemoveConfirm(false);
                    setEdit(null);
                  }}
                />
              ) : (
                <>
                  <label className="search">
                    <img src={asset("526d4.svg")} alt="" />
                    <input
                      aria-label="Cerca un alimento"
                      placeholder="Cerca un alimento"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <div className="filters" aria-label="Filtra per posizione">
                    {["Tutto", "Frigo", "Dispensa"].map((f) => (
                      <button
                        key={f}
                        aria-pressed={filter === f}
                        className={filter === f ? "selected" : ""}
                        onClick={() => setFilter(f)}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <section className="add-food-panel">
                    <Button
                      onClick={() => {
                        setRemoveConfirm(false);
                        setEdit(null);
                      }}
                    >
                      Aggiungi alimento
                    </Button>
                  </section>
                  <div className="food-list">
                    {[...inStock]
                      .sort(
                        (a, b) =>
                          Number(b.priority) - Number(a.priority) ||
                          (daysUntil(a.expires) ?? 99) -
                            (daysUntil(b.expires) ?? 99),
                      )
                      .filter(
                        (f) =>
                          (filter === "Tutto" || f.place === filter) &&
                          f.name
                            .toLowerCase()
                            .includes(query.trim().toLowerCase()),
                      )
                      .map((f) => (
                        <div className="food-item" key={f.id}>
                          <button
                            className="food-row"
                            onClick={() => {
                              setRemoveConfirm(false);
                              setEdit(f);
                            }}
                            aria-label={`Modifica ${f.name}`}
                          >
                            <FoodImage file={artFor(f.name)} />
                            <span className="food-meta">
                              <span className="food-top">
                                <strong>{f.name}</strong>
                                <small>
                                  {formatAmount(f.quantity, f.unit)}
                                </small>
                              </span>
                              <span className="food-tags">
                                <small className={f.priority ? "green" : ""}>
                                  {f.priority
                                    ? "Da usare per primi"
                                    : `In ${f.place.toLowerCase()}`}
                                </small>
                                <ExpiryChip expires={f.expires} />
                              </span>
                            </span>
                          </button>
                          {["pezzi", "confezioni"].includes(f.unit) &&
                            f.quantity >= 1 && (
                              <button
                                className="food-use"
                                aria-label={`Usa 1 ${f.unit === "pezzi" ? "pezzo" : "confezione"} di ${f.name}`}
                                onClick={() => takeOne(f)}
                              >
                                −1
                              </button>
                            )}
                        </div>
                      ))}
                    {!inStock.some(
                      (f) =>
                        (filter === "Tutto" || f.place === filter) &&
                        f.name
                          .toLowerCase()
                          .includes(query.trim().toLowerCase()),
                    ) && (
                      <div className="empty">
                        <h3>Nessun alimento qui.</h3>
                        <p>Cambia filtro o aggiungi ciò che hai.</p>
                        {(query || filter !== "Tutto") && (
                          <Button
                            secondary
                            onClick={() => {
                              setFilter("Tutto");
                              setQuery("");
                            }}
                          >
                            Mostra tutti gli alimenti
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                  <p className="footnote">
                    Tocca un alimento per cambiare quantità, posizione o
                    priorità. Con −1 segni subito un pezzo usato.
                  </p>
                </>
              )}
            </>
          )}
          {tab === "Fridgy" && (
            <>
              <h1 className="sr-only" ref={heading} tabIndex={-1}>
                Parla con Fridgy
              </h1>
              <div className={`fridgy-mode ${fridgy ? "on" : ""}`}>
                <p>
                  {fridgy
                    ? aiFailure
                      ? "Ultima risposta in modalità locale: il servizio AI non era disponibile. Puoi riprovare o verificare un altro modello."
                      : `AI attiva · ${providers[fridgy.provider].label}, ${fridgy.model}${fridgyFromFile ? " · chiave dal file locale" : ""}. Fridgy vede dispensa, pasti e spesa; le modifiche le confermi tu.`
                    : "Suggerimenti dalle tue scorte, senza AI generativa."}
                </p>
                {
                  <button
                    className="text-button"
                    onClick={() => setFridgySetup(true)}
                  >
                    {fridgy ? "Impostazioni AI" : "Attiva l’AI gratuita"}
                  </button>
                }
              </div>
              <button
                className="text-button"
                disabled={thinking}
                onClick={() => setResetChatOpen(true)}
              >
                Nuova chat
              </button>
              {aiFailure && (
                <Button
                  secondary
                  disabled={thinking}
                  onClick={() => send(aiFailure.text, aiFailure.base)}
                >
                  Riprova con AI
                </Button>
              )}
              <div
                className="messages"
                role="log"
                aria-label="Conversazione con Fridgy"
                aria-live="polite"
                ref={log}
              >
                {messages.map((m, i) => (
                  <div key={i} className={`message ${m.role}`}>
                    <span className="message-author">
                      {m.role === "user"
                        ? "Tu"
                        : m.ai
                          ? "Fridgy · AI"
                          : "Fridgy · Locale"}
                    </span>
                    <p>{m.text}</p>
                    {m.actions && m.actions.length > 0 && (
                      <div className="message-actions">
                        {m.actions.map((action, n) => {
                          const done = doneActions.includes(actionKey(i, n));
                          const option = proposal(action);
                          // Once applied, keep showing what was added.
                          const details =
                            (done && action.saved) || option.details;
                          const button = (
                            <button
                              key={n}
                              disabled={done || !option.available || thinking}
                              onClick={() => runAction(action, actionKey(i, n))}
                            >
                              {done ? "Fatto · " : ""}
                              {(done && action.receipt) || option.label}
                            </button>
                          );
                          if (!details) return button;
                          return (
                            <div className="edit-details" key={n}>
                              {details.title && (
                                <strong>{details.title}</strong>
                              )}
                              {details.rows.length > 0 && (
                                <ul>
                                  {details.rows.map((row) => (
                                    <li key={row.name}>
                                      <img
                                        src={asset(artFor(row.name))}
                                        alt=""
                                      />
                                      <span>{row.name}</span>
                                      <small>{row.detail}</small>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {details.notes.map((note) => (
                                <small key={note}>{note}</small>
                              ))}
                              {button}
                              {!done &&
                                details.skipped &&
                                action.type === "spesa-lista" && (
                                  <button
                                    className="secondary-action"
                                    disabled={thinking}
                                    onClick={() =>
                                      runAction(
                                        { ...action, all: true },
                                        actionKey(i, n),
                                      )
                                    }
                                  >
                                    Aggiungi tutti, anche quelli che hai già
                                  </button>
                                )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
                {thinking && (
                  <div className="message bot typing">
                    <span className="message-author">Fridgy · AI</span>
                    <p>
                      <span className="sr-only">Fridgy sta scrivendo</span>
                      <i />
                      <i />
                      <i />
                    </p>
                  </div>
                )}
              </div>
              <div className="quick-replies" aria-label="Risposte rapide">
                {(fridgy
                  ? [
                      "Cosa cucino stasera?",
                      "Stasera mangio fuori",
                      "Cosa rischio di sprecare?",
                      "Organizza i prossimi giorni",
                    ]
                  : ["Per due, 20 minuti", "Solo per me", "Senza uova"]
                ).map((t) => (
                  <button key={t} onClick={() => send(t)}>
                    {t}
                  </button>
                ))}
              </div>
              {showIdeas && (
                <section className="ideas" aria-label="Proposte di Fridgy">
                  {ideas.map((id, i) => (
                    <button
                      className={`recipe-option with-dish ${i === 0 ? "highlight" : ""}`}
                      key={id}
                      onClick={() => {
                        setDetailServingsOverride(null);
                        setDetail(id);
                      }}
                    >
                      <img
                        className="dish"
                        src={asset(dishArt(recipes[id].title))}
                        alt=""
                      />
                      <strong>{recipes[id].title}</strong>
                      <small>
                        {recipes[id].time} min
                        {"riso" in needs(id, 1) ? "*" : ""} ·{" "}
                        {recipes[id].effort} · {chatServings}{" "}
                        {chatServings === 1 ? "persona" : "persone"}
                      </small>
                    </button>
                  ))}
                  {ideas.some((id) => "riso" in needs(id, 1)) && (
                    <small>
                      * Verifica il tempo sulla confezione del riso.
                    </small>
                  )}
                </section>
              )}
              <form
                className="composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
              >
                <input
                  aria-label="Messaggio per Fridgy"
                  placeholder="Scrivi a Fridgy…"
                  value={draft}
                  maxLength={500}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button
                  aria-label="Invia messaggio"
                  disabled={!draft.trim() || thinking}
                >
                  <img src={asset("abf5f.svg")} alt="" />
                </button>
              </form>
            </>
          )}
          {tab === "Pasti" && (
            <>
              <div className="intro">
                <h1 ref={heading} tabIndex={-1}>
                  I tuoi pasti
                </h1>
                <p>
                  {nextMeals.length === 1
                    ? "1 pasto in programma"
                    : nextMeals.length + " pasti in programma"}
                </p>
              </div>
              <div
                className="pantry-switch"
                aria-label="Prossimo pasto e settimana"
              >
                <button
                  aria-pressed={mealsView === "next"}
                  onClick={() => setMealsView("next")}
                >
                  Prossimo pasto
                </button>
                <button
                  aria-pressed={mealsView === "week"}
                  onClick={() => setMealsView("week")}
                >
                  Settimana <span>{nextMeals.length}</span>
                </button>
              </div>
              <div className="pasti-tools">
                <button onClick={() => openCatalog()}>Ricettario</button>
                <button onClick={openShopping}>
                  Spesa
                  <span className="count">
                    {state.shopping.filter((i) => !i.checked).length}
                  </span>
                </button>
              </div>
              {mealsView === "week" ? (
                <WeekPlan
                  state={state}
                  // Until the person picks a day, open on the next planned meal.
                  day={weekDay ?? next?.date}
                  onDayChange={setWeekDay}
                  onGoShopping={openShopping}
                  shoppingCount={
                    state.shopping.filter((i) => !i.checked).length
                  }
                  onAdd={(date, slot) => setWeekPick({ date, slot })}
                  onMove={(id, date, slot) => moveMeal(id, date, slot)}
                  onRemove={(id) =>
                    change(
                      (s) => ({
                        ...s,
                        week: s.week.filter((m) => m.id !== id),
                      }),
                      "Pasto tolto dal calendario. Scorte invariate.",
                    )
                  }
                  onCook={(id) =>
                    change(
                      (s) => cookMeal(s, id),
                      "Pasto cucinato e scorte aggiornate.",
                    )
                  }
                  onOpen={(meal) => openRecipe(meal.recipe, meal.servings)}
                  onBuy={(items) =>
                    change(
                      (s) => ({
                        ...s,
                        shopping: addShoppingIngredients(s.shopping, items, {
                          id: "week-plan",
                          title: "Pasti della settimana",
                        }),
                      }),
                      "Mancanti aggiunti alla lista della spesa.",
                    )
                  }
                />
              ) : (
                <>
                  {mealCard()}
                  <div className="button-pair">
                    <Button secondary onClick={() => openCatalog()}>
                      {next ? "Cambia ricetta" : "Scegli una ricetta"}
                    </Button>
                    <Button
                      secondary
                      onClick={() => {
                        setCompareFocus(null);
                        setCompareOpen(true);
                      }}
                    >
                      Confronta opzioni
                    </Button>
                  </div>
                  {next && nextInfo ? (
                    (() => {
                      const options = occasions(next.id).filter(
                        (o) => o.value !== `${next.date}|${next.slot}`,
                      );
                      const after = (o: { date: string; slot: MealSlot }) =>
                        o.date > next.date ||
                        (o.date === next.date &&
                          o.slot === "Cena" &&
                          next.slot === "Pranzo");
                      const target =
                        options.find((o) => o.value === moveTo) ||
                        options.find((o) => after(o) && !o.taken) ||
                        options.find((o) => !o.taken) ||
                        options[0];
                      const servings = moveServings ?? next.servings;
                      const enough = available(
                        state.foods,
                        next.recipe,
                        servings,
                      );
                      return (
                        <>
                          <Button
                            secondary
                            onClick={() =>
                              openRecipe(next.recipe, next.servings)
                            }
                          >
                            {importedMeal
                              ? "Leggi ingredienti e preparazione"
                              : "Vedi preparazione"}
                          </Button>
                          <div className="event">
                            <img src={asset("8c6f1.svg")} alt="" />
                            {occasionLabel(next) === "Stasera"
                              ? "Stasera mangio fuori"
                              : "Cambia il programma"}
                          </div>
                          <div className="destination" id="postpone">
                            <label>
                              Nuova occasione
                              <select
                                value={target?.value || ""}
                                onChange={(e) => setMoveTo(e.target.value)}
                              >
                                {options.map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.label}
                                    {o.taken
                                      ? ` · sostituisce ${mealInfo(o.taken.recipe).title}`
                                      : ""}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Porzioni
                              <select
                                value={servings}
                                onChange={(e) =>
                                  setMoveServings(Number(e.target.value))
                                }
                              >
                                <option value={1}>
                                  Solo per me · 1 porzione
                                </option>
                                <option value={2}>Per due · 2 porzioni</option>
                              </select>
                            </label>
                          </div>
                          <section className="card impact">
                            <h2>Prima di spostare</h2>
                            {target?.taken && (
                              <p className="warning occupied-warning">
                                <span aria-hidden="true">! </span>Questa
                                occasione è occupata da{" "}
                                {mealInfo(target.taken.recipe).title}.
                                Confermando, quel pasto verrà tolto dal
                                calendario.
                              </p>
                            )}
                            {(servings !== next.servings || target?.taken) &&
                              target && (
                                <ImpactSummary
                                  rows={planImpact(
                                    state,
                                    withMealMoved(
                                      state,
                                      next.id,
                                      target.date,
                                      target.slot,
                                      servings,
                                    ),
                                  )}
                                />
                              )}
                            <p>
                              Il pasto resta nel calendario e impegna gli
                              ingredienti una sola volta. Con{" "}
                              {servings === 1 ? "una porzione" : "due porzioni"}{" "}
                              servono:
                            </p>
                            <MealNeedsList
                              recipe={next.recipe}
                              servings={servings}
                              foods={state.foods}
                            />
                            <p>
                              Nessun ingrediente viene segnato come consumato.
                            </p>
                            <small className={enough ? "green" : "warning"}>
                              {enough
                                ? "Nessun nuovo acquisto necessario per le quantità verificate (olio e sale da verificare)."
                                : "Quantità insufficienti: aggiorna le scorte o scegli un’altra preparazione."}
                            </small>
                          </section>
                          <Button
                            disabled={!target}
                            onClick={() => {
                              if (!target) return;
                              moveMeal(
                                next.id,
                                target.date,
                                target.slot,
                                servings,
                              );
                              setMoveTo("");
                              setMoveServings(null);
                            }}
                          >
                            Conferma lo spostamento
                          </Button>
                          <Button
                            secondary
                            onClick={() => setConsumeConfirm(true)}
                            disabled={
                              !available(
                                state.foods,
                                next.recipe,
                                next.servings,
                              )
                            }
                          >
                            Ho cucinato questo pasto
                          </Button>
                          <p className="footnote">
                            Le scorte cambiano solo quando confermi ciò che hai
                            usato.
                          </p>
                        </>
                      );
                    })()
                  ) : (
                    <Button onClick={startIdeas}>Scegli un nuovo pasto</Button>
                  )}
                </>
              )}
            </>
          )}
        </main>
        <nav className="bottom-nav" aria-label="Navigazione principale">
          {(Object.keys(icons) as Tab[]).map((item) => (
            <button
              key={item}
              aria-current={tab === item ? "page" : undefined}
              onClick={() => go(item)}
            >
              <span>
                <img src={asset(icons[item])} alt="" />
                {item}
              </span>
            </button>
          ))}
        </nav>
      </div>
      <div
        role="status"
        className={`toast ${notice ? "visible" : ""} ${undo && notice === undo.label ? "with-undo" : ""}`}
      >
        <span>{notice}</span>
        {undo && notice === undo.label && (
          <button className="toast-undo" onClick={undoLast}>
            Annulla
          </button>
        )}
      </div>
      {catalogOpen && (
        <RecipeCatalog
          initialId={catalogInitialId}
          initialQuery={catalogQuery}
          initialFilter={catalogMemory.filter}
          maxTime={timeLimit}
          onMaxTimeChange={setTimeLimit}
          onRemember={(query, filter) => setCatalogMemory({ query, filter })}
          onCompare={(focus) => {
            setCompareFocus(focus);
            setCatalogOpen(false);
            setCompareOpen(true);
          }}
          foods={state.foods}
          favoriteIds={state.favoriteIds}
          onToggleFavorite={(id) =>
            setState((s) => ({
              ...s,
              favoriteIds: s.favoriteIds.includes(id)
                ? s.favoriteIds.filter((value) => value !== id)
                : [...s.favoriteIds, id],
            }))
          }
          onAddIngredients={(ingredients, meal) =>
            change(
              (s) => ({
                ...s,
                shopping: addShoppingIngredients(s.shopping, ingredients, meal),
              }),
              "Lista della spesa aggiornata. Scorte invariate.",
            )
          }
          week={state.week}
          planTarget={catalogTarget}
          onPlan={(meal, date, slot, servings) => {
            setCatalogOpen(false);
            setCatalogTarget(null);
            openWeek();
            planMeal(`catalog:${meal.id}`, date, slot, servings);
          }}
          onOpenShopping={openShopping}
          onClose={() => {
            setCatalogOpen(false);
            setCatalogTarget(null);
          }}
          onSelect={(meal, servings) => {
            setCatalogOpen(false);
            setMealsView("next");
            go("Pasti");
            replaceNext(`catalog:${meal.id}`, servings);
          }}
        />
      )}
      {compareOpen &&
        (() => {
          const todayDinnerFree = !upcomingMeals(state.week).some(
            (m) => m.date === isoDay(0) && m.slot === "Cena",
          );
          const planningTonight = Boolean(compareFocus && todayDinnerFree);
          return (
            <CompareMeals
              foods={planningTonight ? freeFoods(state) : state.foods}
              current={planningTonight ? null : (next?.recipe ?? null)}
              initialServings={planningTonight ? 1 : (next?.servings ?? 2)}
              title={
                planningTonight
                  ? "Scegli per stasera"
                  : next
                    ? `Confronta per ${occasionLabel(next).toLowerCase()}`
                    : "Confronta le opzioni"
              }
              chooseLabel={
                planningTonight ? "Metti in programma stasera" : "Scegli questa"
              }
              focus={compareFocus}
              onFocusChange={setCompareFocus}
              maxTime={timeLimit}
              onMaxTimeChange={setTimeLimit}
              impactFor={
                !planningTonight && next
                  ? (id, servings) => (
                      <ImpactSummary
                        rows={planImpact(
                          state,
                          withNextReplaced(state, id, servings),
                        )}
                      />
                    )
                  : undefined
              }
              onCatalog={() => {
                setCompareOpen(false);
                openCatalog(null, compareFocus?.name);
              }}
              onClose={() => setCompareOpen(false)}
              onPostpone={
                planningTonight
                  ? undefined
                  : () => {
                      setCompareOpen(false);
                      go("Pasti");
                      setTimeout(
                        () =>
                          document
                            .getElementById("postpone")
                            ?.scrollIntoView({ block: "center" }),
                        50,
                      );
                    }
              }
              onChoose={(id, servings) => {
                setCompareOpen(false);
                go("Oggi");
                if (planningTonight) planMeal(id, isoDay(0), "Cena", servings);
                else replaceNext(id, servings);
              }}
            />
          );
        })()}
      {weekPick && (
        <CompareMeals
          title={`${dayLabel(weekPick.date)}, ${weekPick.slot.toLowerCase()}`}
          intro="Le quantità tengono conto dei pasti già previsti. Puoi pianificare anche una preparazione a cui manca qualcosa: lo trovi fra gli acquisti."
          chooseLabel="Metti in programma"
          allowMissing
          foods={freeFoods(state)}
          current={null}
          initialServings={2}
          onCatalog={() => {
            setCatalogTarget(weekPick);
            setWeekPick(null);
            openCatalog();
          }}
          onClose={() => setWeekPick(null)}
          onChoose={(id, servings) => {
            planMeal(id, weekPick.date, weekPick.slot, servings);
            setWeekPick(null);
          }}
        />
      )}
      {fridgySetup && (
        <FridgySetup
          current={fridgy}
          fromFile={fridgyFromFile}
          onClose={() => setFridgySetup(false)}
          onSave={(settings) => {
            const saved = saveFridgySettings(settings);
            setFridgy(settings);
            if (!settings) setFridgyFromFile(false);
            setAiFailure(null);
            setFridgySetup(false);
            setShowIdeas(false);
            setDoneActions([]);
            setMessages([
              {
                role: "bot",
                ai: Boolean(settings),
                text: settings
                  ? aiGreeting
                  : "Sono tornato alla modalità locale. Per quante persone cucini e quanto tempo vuoi dedicare?",
              },
            ]);
            setNotice(
              !settings
                ? "Chiave rimossa da questo browser."
                : saved
                  ? "Fridgy con AI attivo su questo browser."
                  : "AI attiva solo per questa sessione: il browser non consente il salvataggio.",
            );
          }}
        />
      )}
      {stockAll && (
        <StockAll
          items={state.shopping}
          onClose={() => setStockAll(false)}
          onConfirm={(rows) => {
            change(
              (s) =>
                stockPurchases(
                  s,
                  rows,
                  () =>
                    globalThis.crypto?.randomUUID?.() ??
                    `food-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                ),
              rows.length === 1
                ? "1 alimento portato in dispensa e tolto dalla lista."
                : `${rows.length} alimenti portati in dispensa e tolti dalla lista.`,
            );
            setStockAll(false);
          }}
        />
      )}
      {showIntro && <Onboarding onDone={() => setShowIntro(false)} />}
      {edit !== undefined && (
        <Modal
          title={
            purchase
              ? "Registra l’acquisto"
              : edit
                ? "Modifica alimento"
                : "Aggiungi alimento"
          }
          onClose={() => {
            setEdit(undefined);
            setPurchase(null);
          }}
        >
          {purchase && (
            <p>
              Indica la quantità comprata e dove conservarla. Verrà aggiunta
              come nuova scorta; le scorte già presenti restano disponibili.
            </p>
          )}
          <form className="food-form" onSubmit={saveFood} noValidate>
            <label>
              Nome
              <input
                ref={nameField}
                name="name"
                placeholder="Per esempio ceci, latte, pane…"
                defaultValue={edit?.name || purchase?.name}
                maxLength={80}
                autoComplete="off"
                autoCapitalize="sentences"
                aria-invalid={formError?.field === "name"}
                aria-describedby={
                  formError?.field === "name" ? "food-form-error" : undefined
                }
                onInput={() => formError && setFormError(null)}
              />
            </label>
            {formError?.field === "name" && (
              <p className="field-error" id="food-form-error" role="alert">
                {formError.text}
              </p>
            )}
            {!edit && !purchase && (
              <div className="name-suggestions">
                <small id="name-suggestions-hint">
                  Suggerimenti, facoltativi: tocca per compilare
                </small>
                <div
                  className="name-chips"
                  role="group"
                  aria-labelledby="name-suggestions-hint"
                >
                  {[
                    "Zucchine",
                    "Uova",
                    "Riso",
                    "Pomodori",
                    "Pasta",
                    "Latte",
                    "Pane",
                    "Ceci",
                    "Lenticchie",
                    "Carote",
                    "Mozzarella",
                    "Pollo",
                    "Yogurt",
                    "Mele",
                  ].map((name) => (
                    <button
                      type="button"
                      key={name}
                      onClick={() => {
                        const defaults = purchaseDefaults(name);
                        if (nameField.current) nameField.current.value = name;
                        if (unitField.current)
                          unitField.current.value = defaults.unit;
                        if (placeField.current)
                          placeField.current.value = defaults.place;
                        setFormError(null);
                        quantityField.current?.focus();
                        quantityField.current?.select();
                      }}
                    >
                      <FoodImage file={artFor(name)} size={22} />
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="form-row">
              <label>
                Quantità
                <input
                  ref={quantityField}
                  name="quantity"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  defaultValue={
                    purchase
                      ? ""
                      : String(edit?.quantity || 1).replace(".", ",")
                  }
                  aria-invalid={formError?.field === "quantity"}
                  aria-describedby={
                    formError?.field === "quantity"
                      ? "food-form-error"
                      : undefined
                  }
                  onInput={() => formError && setFormError(null)}
                />
              </label>
              <label>
                Unità
                <select
                  ref={unitField}
                  name="unit"
                  defaultValue={edit?.unit || "pezzi"}
                >
                  <option>pezzi</option>
                  <option>g</option>
                  <option>kg</option>
                  <option>ml</option>
                  <option>l</option>
                  <option>confezioni</option>
                </select>
              </label>
            </div>
            {formError?.field === "quantity" && (
              <p className="field-error" id="food-form-error" role="alert">
                {formError.text}
              </p>
            )}
            <label>
              Dove si trova
              <select
                ref={placeField}
                name="place"
                defaultValue={edit?.place || "Frigo"}
              >
                <option>Frigo</option>
                <option>Dispensa</option>
              </select>
            </label>
            <label>
              Da consumare entro (facoltativo)
              <input
                name="expires"
                type="date"
                defaultValue={edit?.expires || ""}
              />
            </label>
            <label className="checkbox">
              <input
                name="priority"
                type="checkbox"
                defaultChecked={edit?.priority}
              />
              Da usare per primi
            </label>
            <Button type="submit">Salva alimento</Button>
            {edit && (
              <>
                {removeConfirm ? (
                  <>
                    <p>
                      Rimuovere {edit.name} dalla dispensa? Indica com’è andata:
                      serve solo al tuo riepilogo.
                    </p>
                    <div className="button-pair">
                      <Button
                        secondary
                        onClick={() => removeFood(edit, "finito")}
                      >
                        L’ho finito
                      </Button>
                      <Button
                        secondary
                        onClick={() => removeFood(edit, "buttato")}
                      >
                        L’ho buttato
                      </Button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setRemoveConfirm(true)}
                  >
                    Rimuovi alimento
                  </button>
                )}
              </>
            )}
          </form>
        </Modal>
      )}
      {detail &&
        (() => {
          const detailServings =
            detailServingsOverride ??
            (tab === "Fridgy" ? chatServings : next?.servings || 2);
          const detailOption = compareOptions(state.foods, detailServings).find(
            (o) => o.id === detail,
          )!;
          const detailMissing = detailOption.items.filter((i) => !i.ok);
          return (
            <Modal
              title={recipes[detail].title}
              onClose={() => setDetail(null)}
            >
              <img
                className="dish-cover"
                src={asset(dishArt(recipes[detail].title))}
                alt=""
              />
              <p>
                {recipes[detail].time} minuti stimati · {detailServings}{" "}
                {detailServings === 1 ? "porzione" : "porzioni"}
              </p>
              <h3 className="detail-heading">Ingredienti</h3>
              <ul className="compare-ingredients">
                {detailOption.items.map((i) => (
                  <li key={i.key} className={i.ok ? "ok" : "missing"}>
                    <span aria-hidden="true">{i.ok ? "✓" : "!"}</span>
                    <img
                      className="pantry-mini"
                      alt=""
                      src={asset(artFor(i.name))}
                    />
                    {i.name}: {formatAmount(i.need, i.unit)}
                    <small>
                      {i.ok
                        ? ` · ne hai ${i.have}`
                        : ` · ne mancano ${i.need - i.have}`}
                    </small>
                  </li>
                ))}
              </ul>
              {detailMissing.length > 0 && (
                <>
                  <Button
                    secondary
                    onClick={() => {
                      change(
                        (s) => ({
                          ...s,
                          shopping: addShoppingIngredients(
                            s.shopping,
                            detailMissing.map((i) => ({
                              name: i.name,
                              measure: formatAmount(i.need - i.have, i.unit),
                            })),
                            { id: detail, title: recipes[detail].title },
                          ),
                        }),
                        "Mancanti aggiunti alla lista della spesa.",
                      );
                    }}
                  >
                    Aggiungi i mancanti alla spesa ({detailMissing.length})
                  </Button>
                  <button
                    className="text-button"
                    onClick={() => {
                      setDetail(null);
                      openShopping();
                    }}
                  >
                    Apri lista della spesa
                  </button>
                </>
              )}
              <h3 className="detail-heading">Preparazione</h3>
              <ol>
                {recipes[detail].steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="footnote">
                Verifica ingredienti, quantità e vincoli personali prima di
                cucinare.
              </p>
              <Button
                disabled={!available(state.foods, detail, detailServings)}
                onClick={() => {
                  go("Oggi");
                  planMeal(
                    detail,
                    isoDay(0),
                    "Cena",
                    detailServings,
                    `${recipes[detail].title} in programma per stasera. Scorte invariate.`,
                  );
                  setDetail(null);
                }}
              >
                Salva per stasera
              </Button>
            </Modal>
          );
        })()}

      {consumeConfirm && (
        <Modal
          title="Confermi gli ingredienti usati?"
          onClose={() => setConsumeConfirm(false)}
        >
          {next && (
            <CookSummary recipe={next.recipe} servings={next.servings} />
          )}
          <p className="footnote">
            Se hai usato quantità diverse, annulla e correggi prima le scorte.
          </p>
          <Button
            onClick={() => {
              if (next)
                change(
                  (s) => cookMeal(s, next.id),
                  "Pasto cucinato e scorte aggiornate.",
                );
              setConsumeConfirm(false);
            }}
          >
            Conferma consumo
          </Button>
        </Modal>
      )}
      {resetChatOpen && (
        <Modal
          title="Iniziare una nuova chat?"
          onClose={() => setResetChatOpen(false)}
        >
          <p>
            I messaggi e le proposte di questa conversazione saranno cancellati
            anche da questo browser. Chiave AI, alimenti, pasti e spesa restano
            salvati.
          </p>
          <Button
            onClick={() => {
              setMessages([
                {
                  role: "bot",
                  ai: !!fridgy,
                  text: fridgy
                    ? aiGreeting
                    : "Ciao! Ripartiamo: per quante persone cucini e quanto tempo hai?",
                },
              ]);
              setDoneActions([]);
              setDraft("");
              setChatServings(2);
              setChatTime(20);
              setExcluded([]);
              setShowIdeas(false);
              setAiFailure(null);
              setResetChatOpen(false);
              setNotice("Nuova chat avviata.");
            }}
          >
            Svuota e ricomincia
          </Button>
          <Button secondary onClick={() => setResetChatOpen(false)}>
            Mantieni la chat
          </Button>
        </Modal>
      )}
      {showSettings && (
        <Modal
          title="Il tuo profilo"
          onClose={() => {
            setShowSettings(false);
            setResetConfirm(false);
          }}
        >
          <form
            className="profile-form"
            onSubmit={(e) => {
              e.preventDefault();
              const value = draftName.trim();
              if (!value) return;
              try {
                localStorage.setItem("ciby-name", value);
              } catch {
                setStorageError(true);
              }
              setName(value);
              setShowSettings(false);
              setResetConfirm(false);
            }}
          >
            <label>
              Nome
              <input
                maxLength={32}
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
              />
            </label>
            <Button
              type="submit"
              disabled={!draftName.trim() || draftName.trim() === name}
            >
              Salva nome
            </Button>
          </form>
          <p>Il profilo, la dispensa e i pasti restano su questo browser.</p>
          <fieldset className="theme-picker">
            <legend>Aspetto</legend>
            <p>Colori più scuri per usare CIBY di notte.</p>
            <div>
              {(
                [
                  ["system", "Automatico"],
                  ["light", "Chiaro"],
                  ["dark", "Notte"],
                ] as [Theme, string][]
              ).map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="theme"
                    value={value}
                    checked={theme === value}
                    onChange={() => setTheme(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
            <small>
              Automatico segue il tema del dispositivo. La scelta resta salvata
              in questo browser.
            </small>
          </fieldset>
          <Button
            secondary
            onClick={() => {
              setShowSettings(false);
              setShowIntro(true);
            }}
          >
            Rivedi l’introduzione
          </Button>
          {resetConfirm ? (
            <Button
              onClick={() => {
                setState(structuredClone(initialState));
                setFilter("Tutto");
                setQuery("");
                setCatalogMemory({ query: "", filter: "Tutte" });
                setTimeLimit(30);
                setWeekDay(undefined);
                setUndo(null);
                setMessages([
                  {
                    role: "bot",
                    text: "Ripartiamo. Per quante persone cucini e quanto tempo hai?",
                  },
                ]);
                setShowIdeas(false);
                setExcluded([]);
                setDoneActions([]);
                setShowSettings(false);
                setResetConfirm(false);
                go("Oggi");
                setNotice("Dati iniziali ripristinati.");
              }}
            >
              Sostituisci scorte, pasti, preferiti, storico e spesa
            </Button>
          ) : (
            <Button secondary onClick={() => setResetConfirm(true)}>
              Ripristina dati iniziali
            </Button>
          )}
        </Modal>
      )}
    </div>
  );
}
