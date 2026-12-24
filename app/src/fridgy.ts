import { editTag, recipeAction, type EditAction } from "./commands";
import { findRecipe, isGroup, toPantryRow } from "./ingredientLists";
import {
  compareOptions,
  dayLabel,
  daysUntil,
  isoDay,
  available,
  formatAmount,
  isLocalRecipe,
  mealInfo,
  mealNeeds,
  nextMeal,
  occasionLabel,
  upcomingMeals,
  weekBalance,
  weekToConfirm,
  type MealSlot,
  type RecipeRef,
  type State,
} from "./domain";
import { catalogMeals } from "./catalog";

/**
 * Fridgy with a real language model, without a CIBY backend.
 *
 * The browser calls a free, OpenAI-compatible endpoint directly, with a key
 * that each person creates for themselves and that is stored only in their
 * browser. No key is ever part of the repository or of the build, so nobody in
 * the team shares a key. Without a key Fridgy keeps working as the rule-based
 * demo.
 */
export type ProviderId = "gemini" | "groq" | "openrouter";
export const providers: Record<
  ProviderId,
  {
    label: string;
    base: string;
    keyUrl: string;
    keyHint: string;
    note: string;
    /** Ordered preferences among the models the key can actually use. */
    prefer: RegExp[];
    usable: (id: string) => boolean;
  }
> = {
  gemini: {
    label: "Google Gemini",
    base: "https://generativelanguage.googleapis.com/v1beta/openai",
    keyUrl: "https://aistudio.google.com/apikey",
    keyHint: "Inizia di solito con AIza…",
    note: "Account Google, senza carta di credito. Nel piano gratuito Google può usare le richieste per migliorare i suoi prodotti.",
    prefer: [/flash-lite/, /flash/, /gemini/],
    usable: (id) =>
      /gemini/.test(id) &&
      !/embedding|image|tts|audio|live|veo|imagen|robotics|computer-use/.test(
        id,
      ),
  },
  groq: {
    label: "Groq",
    base: "https://api.groq.com/openai/v1",
    keyUrl: "https://console.groq.com/keys",
    keyHint: "Inizia con gsk_…",
    note: "Registrazione gratuita, senza carta di credito. Modelli aperti molto veloci.",
    prefer: [
      /llama-3\.3-70b/,
      /gpt-oss-120b/,
      /70b|120b/,
      /llama|qwen|gpt-oss/,
    ],
    usable: (id) => !/whisper|guard|tts|playai|orpheus|compound/.test(id),
  },
  openrouter: {
    label: "OpenRouter (modelli :free)",
    base: "https://openrouter.ai/api/v1",
    keyUrl: "https://openrouter.ai/settings/keys",
    keyHint: "Inizia con sk-or-…",
    note: "Solo i modelli gratuiti, con un limite giornaliero di richieste più basso.",
    prefer: [/llama-3\.3-70b/, /gemini/, /llama|qwen|deepseek|mistral/],
    usable: (id) => id.endsWith(":free"),
  },
};

export type FridgySettings = {
  provider: ProviderId;
  key: string;
  model: string;
};
const storageKey = "ciby-fridgy";

export function loadFridgySettings(): FridgySettings | null {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey) || "null");
    return s &&
      Object.hasOwn(providers, s.provider) &&
      typeof s.key === "string" &&
      s.key.trim() &&
      typeof s.model === "string" &&
      s.model
      ? { provider: s.provider, key: s.key, model: s.model }
      : null;
  } catch {
    return null;
  }
}
export function saveFridgySettings(settings: FridgySettings | null) {
  try {
    if (settings) localStorage.setItem(storageKey, JSON.stringify(settings));
    else localStorage.removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Development only: settings from ../secrets/fridgy.local.env, served by the
 * Vite plugin in scripts/fridgy-local-key.mjs. The model chosen in the app is
 * kept while provider and key stay the same; otherwise FRIDGY_MODEL, otherwise
 * the recommended model for that key. Returns null when there is no file.
 */
export async function loadLocalFridgy(
  saved: FridgySettings | null,
): Promise<FridgySettings | null> {
  let file: { provider?: unknown; key?: unknown; model?: unknown } | null =
    null;
  try {
    const response = await fetch("/__ciby/fridgy-local", {
      cache: "no-store",
    });
    if (response.ok) file = await response.json();
  } catch {
    return null;
  }
  if (
    !file ||
    typeof file.key !== "string" ||
    !file.key.trim() ||
    typeof file.provider !== "string" ||
    !Object.hasOwn(providers, file.provider)
  )
    return null;
  const provider = file.provider as ProviderId;
  const key = file.key.trim();
  if (saved && saved.provider === provider && saved.key === key) return saved;
  let model = typeof file.model === "string" ? file.model.trim() : "";
  if (!model) model = (await listModels({ provider, key }).catch(() => []))[0];
  return model ? { provider, key, model } : null;
}

const chatKey = "ciby-fridgy-chat";
/** The conversation survives a reload in this browser; actions keep their state. */
export function loadChat<T>(): { messages: T[]; done: string[] } | null {
  try {
    const value = JSON.parse(localStorage.getItem(chatKey) || "null");
    return value &&
      Array.isArray(value.messages) &&
      value.messages.length &&
      value.messages.every(
        (m: { role?: unknown; text?: unknown }) =>
          (m?.role === "bot" || m?.role === "user") &&
          typeof m.text === "string",
      ) &&
      Array.isArray(value.done)
      ? {
          messages: value.messages.slice(-40),
          done: value.done.filter((d: unknown) => typeof d === "string"),
        }
      : null;
  } catch {
    return null;
  }
}
export function saveChat(messages: unknown[], done: string[]) {
  try {
    const kept = messages.slice(-40);
    const offset = messages.length - kept.length;
    // Action keys are "<message index>-<action index>": shift them with the window.
    const shifted = done.flatMap((key) => {
      const [index, n] = key.split("-").map(Number);
      return index - offset >= 0 ? [`${index - offset}-${n}`] : [];
    });
    localStorage.setItem(
      chatKey,
      JSON.stringify({ messages: kept, done: shifted }),
    );
  } catch {
    /* the chat simply starts again next time */
  }
}

export class FridgyError extends Error {
  constructor(
    public kind:
      | "key"
      | "limit"
      | "network"
      | "empty"
      | "provider"
      | "temporary"
      | "model",
    message: string,
  ) {
    super(message);
  }
}
async function request(
  settings: Pick<FridgySettings, "provider" | "key">,
  path: string,
  body?: unknown,
) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch(providers[settings.provider].base + path, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: `Bearer ${settings.key.trim()}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      if ([502, 503, 504].includes(response.status)) {
        if (attempt === 0) {
          // One bounded retry, on the same provider/model. No hidden model switch.
          const retryAfter = response.headers.get("Retry-After");
          const seconds = Number(retryAfter);
          const delay =
            retryAfter && Number.isFinite(seconds) ? seconds * 1000 : 1200;
          if (delay <= 5000) {
            clearTimeout(timer);
            await new Promise((resolve) =>
              setTimeout(resolve, Math.max(500, delay)),
            );
            continue;
          }
        }
        throw new FridgyError(
          "temporary",
          "Il modello è temporaneamente sovraccarico o non disponibile (" +
            response.status +
            "). Riprova oppure prova un altro modello nelle impostazioni AI. Questo errore non indica una chiave errata.",
        );
      }
      const data = await response.json().catch(() => null);
      if (
        response.status === 401 ||
        response.status === 403 ||
        (response.status === 400 &&
          /API_KEY_INVALID|API key not valid/i.test(
            JSON.stringify(data?.error || {}),
          ))
      )
        throw new FridgyError(
          "key",
          "La chiave non è stata accettata. Controllala nelle impostazioni di Fridgy.",
        );
      if (response.status === 429)
        throw new FridgyError(
          "limit",
          "Hai raggiunto il limite gratuito o la quota disponibile per questo modello. Verifica le quote del progetto oppure riprova più tardi.",
        );
      if (response.status === 404)
        throw new FridgyError(
          "model",
          "Questo modello non è disponibile per la chiave. Aggiorna l’elenco nelle impostazioni AI e provane un altro.",
        );
      if (!response.ok)
        throw new FridgyError(
          "provider",
          `Il servizio ha rifiutato la richiesta (${response.status}). Verifica servizio e modello nelle impostazioni AI.`,
        );
      if (!data)
        throw new FridgyError(
          "empty",
          "Il servizio non ha restituito una risposta leggibile.",
        );
      return data;
    } catch (error) {
      if (error instanceof FridgyError) throw error;
      throw new FridgyError(
        "network",
        controller.signal.aborted
          ? "Il servizio non ha risposto in tempo. Riprova tra poco."
          : "Non riesco a raggiungere il servizio. Controlla la connessione.",
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Models this key can use for chat, best candidate first. */
export async function listModels(
  settings: Pick<FridgySettings, "provider" | "key">,
): Promise<string[]> {
  const provider = providers[settings.provider];
  const data = await request(settings, "/models");
  const ids: string[] = (Array.isArray(data?.data) ? data.data : [])
    .map((m: { id?: unknown }) =>
      typeof m?.id === "string" ? m.id.replace(/^models\//, "") : "",
    )
    .filter((id: string) => id && provider.usable(id));
  const rank = (id: string) => {
    const index = provider.prefer.findIndex((p) => p.test(id));
    return index === -1 ? provider.prefer.length : index;
  };
  // Stable models before previews, then the provider's own preference.
  return [...new Set(ids)].sort(
    (a, b) =>
      Number(/preview|exp/.test(a)) - Number(/preview|exp/.test(b)) ||
      rank(a) - rank(b) ||
      b.localeCompare(a),
  );
}

/** Model listing validates authentication, not generation or quota. */
export async function testFridgyModel(settings: FridgySettings) {
  const data = await request(settings, "/chat/completions", {
    model: settings.model,
    messages: [{ role: "user", content: "Rispondi soltanto OK." }],
  });
  if (!data?.choices?.[0]?.message?.content?.trim())
    throw new FridgyError(
      "empty",
      "Il modello non ha risposto alla prova. Scegli un altro modello o riprova.",
    );
}

export type ChatTurn = { role: "user" | "assistant"; content: string };
/**
 * Models lose the list format among the other rules: repeat it right after a
 * message about ingredients, already set for the list or for the pantry.
 */
export function ingredientHint(
  text: string,
): { role: string; content: string }[] {
  if (
    !/ingredient|aliment|occorrente|compra|spesa|lista|dispensa|frigo|serv[eo]|manca/i.test(
      text,
    )
  )
    return [];
  const stored = /comprat|gi[àa] pres|dispensa|\bfrigo/i.test(text);
  const tag = stored ? "dispensa-ricetta" : "spesa-ricetta";
  return [
    {
      role: "system",
      content: `Se l'ultimo messaggio riguarda gli ingredienti di un piatto, rispondi con una sola frase breve seguita da un solo codice, senza fare domande e senza altri codici: [[${tag}:TITOLO:PORZIONI|Ingrediente=misura|Ingrediente=misura]]. Scrivi tutti gli ingredienti abituali del piatto con dosi tipiche (2 porzioni se non indicate), anche quelli già presenti: ci pensa l'app a escluderli. ${
        stored
          ? "Nella frase invita a verificare le quantità e poi a confermare. "
          : ""
      }È una proposta non ancora applicata: inizia la frase con «Ti propongo». Se invece riguarda altro, ignora questa nota.`,
    },
  ];
}
export async function askFridgy(
  settings: FridgySettings,
  state: State,
  history: ChatTurn[],
) {
  const data = await request(settings, "/chat/completions", {
    model: settings.model,
    temperature: 0.4,
    messages: [
      { role: "system", content: systemPrompt(state) },
      ...history.slice(-12),
      ...ingredientHint(history.at(-1)?.content ?? ""),
    ],
  });
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim())
    throw new FridgyError("empty", "Il modello non ha dato una risposta.");
  return parseReply(content);
}

export type FridgyAction =
  | EditAction
  | { type: "ricetta"; id: RecipeRef; servings: number }
  | { type: "spesa"; name: string }
  | {
      type: "settimana";
      id: RecipeRef;
      date: string;
      slot: MealSlot;
      servings: number;
    };

/**
 * The model never changes the app: it can only attach proposals, written as
 * [[...]] tags, that become buttons the person may tap. Unknown or malformed
 * tags are dropped.
 */
export function parseReply(raw: string, today = new Date()) {
  const actions: FridgyAction[] = [];
  const seen = new Set<string>();
  const text = raw
    .replace(/\[\[([^\]]{1,2000})\]\]/g, (_, body: string) => {
      const [type, ...rest] = body.split(":").map((part) => part.trim());
      const servings = (value?: string) => (Number(value) === 1 ? 1 : 2);
      let action: FridgyAction | null = editTag(type, rest, today);
      const ref = refFromTag(rest[0]);
      if (type === "ricetta" && ref)
        action = {
          type,
          id: ref,
          servings: servings(rest[1]),
        };
      else if (type === "spesa-ricetta" || type === "dispensa-ricetta")
        action = recipeListTag(body);
      else if (type === "spesa" && rest.join(":").trim()) {
        const name = rest.join(":").trim().slice(0, 80);
        // "Ingredienti per la carbonara" is not a food to buy.
        if (!isGroup(name)) action = { type, name };
      } else if (
        type === "settimana" &&
        ref &&
        /^[0-6]$/.test(rest[1] || "") &&
        /^(pranzo|cena)$/i.test(rest[2] || "")
      )
        action = {
          type,
          id: ref,
          date: isoDay(Number(rest[1]), today),
          slot: /^pranzo$/i.test(rest[2]) ? "Pranzo" : "Cena",
          servings: servings(rest[3]),
        };
      const key = JSON.stringify(action);
      if (action && !seen.has(key) && actions.length < 30) {
        seen.add(key);
        actions.push(action);
      }
      return "";
    })
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  // Nothing is applied before the tap, whatever the model claims.
  const claimed =
    actions.some((a) => a.type !== "ricetta") &&
    /\b(?:ho|abbiamo) (?:già |appena )?(?:aggiunt|registrat|inserit|mess|salvat|programmat|rimoss|tolt)/i.test(
      text,
    );
  return {
    text: claimed
      ? "Ecco la mia proposta: controlla le quantità e conferma."
      : text || "Ecco cosa ti propongo.",
    actions: groupFoods(actions).slice(0, 6),
  };
}

/**
 * [[spesa-ricetta:Titolo:Porzioni|Nome=misura|…]] for any dish the model
 * knows, or [[spesa-ricetta:ID:Porzioni]] for one in the recipe book.
 */
function recipeListTag(body: string): FridgyAction | null {
  const [head, ...parts] = body.split("|").map((p) => p.trim());
  const [kind, title = "", count] = head.split(":").map((p) => p.trim());
  const asked = Math.round(Number(count));
  const servings = asked >= 1 && asked <= 12 ? asked : 2;
  const items = parts
    .slice(0, 30)
    .map((part) => {
      const [name, ...measure] = part.split("=");
      return {
        name: name.trim(),
        measure: measure
          .join("=")
          .trim()
          .replace(/^(?:quanto\s+basta|q\.? ?b\.?)$/i, "q.b."),
      };
    })
    .filter((i) => i.name && i.name.length <= 80 && !isGroup(i.name));
  const ref = refFromTag(title) ?? (items.length ? null : findRecipe(title));
  if (ref)
    return recipeAction(
      ref,
      servings,
      kind === "dispensa-ricetta" ? "dispensa" : "spesa",
    );
  if (!title || title.length > 80 || !items.length) return null;
  const dish = title.charAt(0).toUpperCase() + title.slice(1);
  return kind === "dispensa-ricetta"
    ? {
        type: "dispensa-lista",
        title: dish,
        servings,
        items: items.map(toPantryRow),
      }
    : { type: "spesa-lista", title: dish, servings, items };
}
/** Several single foods become one list, confirmed with one tap. */
function groupFoods(actions: FridgyAction[]): FridgyAction[] {
  const toBuy = actions.filter((a) => a.type === "spesa");
  const toStore = actions.filter((a) => a.type === "dispensa");
  return actions.flatMap((a): FridgyAction[] => {
    if (a.type === "spesa" && toBuy.length > 1)
      return a === toBuy[0]
        ? [
            {
              type: "spesa-lista",
              items: toBuy.map(({ name }) => ({ name, measure: "" })),
            },
          ]
        : [];
    if (a.type === "dispensa" && toStore.length > 1)
      return a === toStore[0]
        ? [
            {
              type: "dispensa-lista",
              items: toStore.map(({ name, quantity, unit, place }) => ({
                name,
                quantity,
                unit,
                place,
              })),
            },
          ]
        : [];
    return [a];
  });
}

/** Tags carry plain ids: a computable recipe, or a catalog id like "it-carbonara". */
function refFromTag(id = ""): RecipeRef | null {
  if (isLocalRecipe(id)) return id;
  return catalogMeals.some((m) => m.id === id) ? `catalog:${id}` : null;
}

/** Everything Fridgy knows about the person, rebuilt at every message. */
export function userContext(state: State, today = new Date()) {
  const foods = state.foods.filter((f) => f.quantity > 0);
  const lines: string[] = [];
  lines.push(
    `Oggi è ${today.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}.`,
  );
  lines.push(
    "DISPENSA:",
    ...(foods.length
      ? foods.map((f) => {
          const days = daysUntil(f.expires, today);
          return `- ${f.name}: ${formatAmount(f.quantity, f.unit)}, in ${f.place.toLowerCase()}${
            f.priority ? ", segnato «da usare per primi»" : ""
          }${
            days === null
              ? ""
              : days < 0
                ? `, data indicata passata da ${-days} giorni`
                : days === 0
                  ? ", da consumare entro oggi"
                  : `, da consumare entro ${days} giorni`
          }`;
        })
      : ["- vuota"]),
  );
  const next = nextMeal(state, today);
  lines.push(
    "PROSSIMO PASTO (il primo del calendario): " +
      (next
        ? `${mealInfo(next.recipe).title}, ${occasionLabel(next, today).toLowerCase()}, ${next.servings} porzioni`
        : "non scelto"),
  );
  const week = upcomingMeals(state.week, today);
  lines.push(
    "CALENDARIO DEI PROSSIMI 7 GIORNI (unico piano; ogni pasto impegna gli ingredienti una sola volta):",
    ...(week.length
      ? week.map(
          (m) =>
            `- ${dayLabel(m.date, today)} (giorno ${daysUntil(m.date, today)}), ${m.slot.toLowerCase()}: ${mealInfo(m.recipe).title}, ${m.servings} porzioni`,
        )
      : ["- nessuno"]),
  );
  const toConfirm = weekToConfirm(state, today);
  if (toConfirm.length)
    lines.push(
      "QUANTITÀ DA CONFERMARE NEI PASTI PREVISTI: " +
        toConfirm
          .slice(0, 12)
          .map((l) => `${l.name} (${l.meal}: ${l.measure})`)
          .join(", "),
    );
  const balance = weekBalance(state, today);
  const missing = balance.filter((b) => b.missing > 0);
  const free = balance.filter((b) => b.free > 0);
  if (missing.length)
    lines.push(
      "MANCA PER I PASTI PREVISTI: " +
        missing
          .map((b) => `${b.label} ${formatAmount(b.missing, b.unit)}`)
          .join(", "),
    );
  if (free.length)
    lines.push(
      "SCORTE SENZA UN PASTO ASSEGNATO: " +
        free
          .map((b) => `${b.label} ${formatAmount(b.free, b.unit)}`)
          .join(", "),
    );
  const toBuy = state.shopping.filter((i) => !i.checked);
  lines.push(
    "LISTA DELLA SPESA: " +
      (toBuy.length ? toBuy.map((i) => i.name).join(", ") : "vuota"),
  );
  const favorites = catalogMeals.filter((m) =>
    state.favoriteIds.includes(m.id),
  );
  if (favorites.length)
    lines.push(
      "RICETTE PREFERITE: " + favorites.map((m) => m.title).join(", "),
    );
  const recent = state.cooked.slice(-3).map((c) => c.title);
  if (recent.length) lines.push("CUCINATI DI RECENTE: " + recent.join(", "));
  const thrown = state.waste
    .filter((w) => w.outcome === "buttato")
    .slice(-3)
    .map((w) => w.name);
  if (thrown.length)
    lines.push("BUTTATI DI RECENTE (dichiarati): " + thrown.join(", "));
  const two = compareOptions(state.foods, 2);
  const one = compareOptions(state.foods, 1);
  lines.push(
    "RICETTARIO CIBY (le uniche con quantità calcolate; id fra parentesi):",
    ...two.map((o, index) => {
      const lack = o.items
        .filter((i) => !i.ok)
        .map((i) => `${i.name} ${i.need - i.have} ${i.unit}`);
      return `- ${o.title} (${o.id}): ${o.time} min, ${o.effort.toLowerCase()}, ${
        o.veg ? "senza carne e pesce" : "con carne o pesce"
      }. Per 2: ${o.items.map((i) => `${i.name} ${i.need} ${i.unit}`).join(", ")}. ${
        o.ok
          ? "Fattibile ora per 2."
          : one[index].ok
            ? `Fattibile ora solo per 1; per 2 manca ${lack.join(", ")}.`
            : `Per 2 manca ${lack.join(", ")}.`
      }`;
    }),
  );
  lines.push(
    "RICETTARIO ITALIANO (fonti esterne; id fra parentesi; dosi della fonte riportate a 2 porzioni quando verificabili):",
    ...catalogMeals.map((m) => {
      const ref = `catalog:${m.id}` as RecipeRef;
      const lines2 = mealNeeds(ref, 2);
      const verified = lines2.filter((l) => l.verified);
      const open = lines2.filter((l) => !l.verified);
      return `- ${m.title} (${m.id}): ${m.minutes ? `circa ${m.minutes} min` : "tempo non indicato"}. Quantità verificate: ${
        verified.length
          ? verified
              .map((l) => `${l.name} ${formatAmount(l.amount!, l.unit!)}`)
              .join(", ")
          : "nessuna"
      }${open.length ? `; da confermare: ${open.map((l) => l.name).join(", ")}` : ""}. ${
        available(state.foods, ref, 2)
          ? "Le quantità verificate sono coperte dalle scorte."
          : "Mancano alcune quantità verificate."
      }`;
    }),
  );
  return lines.join("\n");
}

export function systemPrompt(state: State, today = new Date()) {
  return `Sei Fridgy, l'assistente di CIBY, un'app che aiuta giovani adulti a scegliere cosa preparare con quello che hanno già in casa, anche quando cambiano i programmi, per ridurre lo spreco domestico.

COME RISPONDI
- In italiano, con tono amichevole e concreto. Al massimo 90 parole, senza elenchi lunghi, senza Markdown e senza tabelle.
- Parti sempre dai dati qui sotto: non inventare alimenti, quantità o pasti che non compaiono. Se un dato manca, chiedilo; per gli ingredienti di un piatto usa invece le dosi tipiche.
- Dai priorità agli alimenti segnati «da usare per primi» o vicini alla data indicata, e alle scorte senza un pasto assegnato.
- Spiega in breve perché una proposta è adatta (ingredienti presenti, tempo, impegno). Se la persona ha poco tempo o poca voglia, proponi la cosa più semplice.
- Se cambia un programma (mangia fuori, manca un ingrediente), confronta due strade: adattare con un'altra preparazione oppure rinviare, dicendo cosa resta da usare e cosa servirebbe comprare.
- Puoi suggerire anche idee libere fuori dal ricettario, ma dichiara che lì le quantità sono indicative e vanno verificate.
- Olio, sale e condimenti non sono tracciati: ricordalo solo se serve.
- Non valuti la sicurezza di un alimento (scaduto, muffa, odore), allergie, diete o condizioni di salute: dillo con chiarezza e invita a verificare l'etichetta o a rivolgersi a un professionista. Una data passata nei dati è solo un'indicazione della persona.
- Se la richiesta non riguarda cibo, pasti, spesa o dispensa, riporta gentilmente la conversazione su questi temi.

PROPOSTE CHE LA PERSONA PUÒ CONFERMARE
Tu non modifichi mai dispensa, pasti o spesa. Puoi però aggiungere in fondo alla risposta, ciascuna su una riga, fino a tre proposte che l'app trasforma in pulsanti:
[[ricetta:ID:PORZIONI]] per aprire una ricetta (PORZIONI 1 o 2)
[[settimana:ID:GIORNO:Pranzo|Cena:PORZIONI]] per metterla in programma (GIORNO da 0 = oggi a 6)
[[spesa:Nome alimento]] per aggiungere un singolo alimento alla lista della spesa. Per più alimenti scrivi un codice per ciascuno: contano come una sola proposta.
[[spesa-ricetta:ID:PORZIONI]] per aggiungere alla spesa tutti gli ingredienti di una ricetta elencata nei dati qui sotto
[[spesa-ricetta:TITOLO:PORZIONI|Ingrediente=misura|Ingrediente=misura]] per qualsiasi altro piatto, anche assente dal ricettario: elenca tu TUTTI gli ingredienti, ciascuno con la dose per quelle porzioni. Esempio: [[spesa-ricetta:Pancake:2|Farina=150 g|Latte=200 ml|Uova=1|Zucchero=20 g|Lievito per dolci=8 g]]
[[dispensa:Nome:QUANTITÀ:UNITÀ:POSIZIONE]] per aggiungere una scorta. Quantità numerica, unità pezzi, confezioni, g, kg, ml oppure l. Posizione Frigo oppure Dispensa. Per più alimenti scrivi un codice per ciascuno: contano come una sola proposta.
[[dispensa-ricetta:ID:PORZIONI]] oppure [[dispensa-ricetta:TITOLO:PORZIONI|Ingrediente=misura|Ingrediente=misura]], come spesa-ricetta, per registrare in dispensa gli ingredienti comprati per un piatto
[[togli-dispensa:Nome:QUANTITÀ:UNITÀ]] per ridurre una scorta oppure [[togli-dispensa:Nome]] solo per rimuoverla interamente
[[togli-spesa:Nome]] per togliere dalla lista della spesa
[[togli-pasto:GIORNO:Pranzo|Cena]] per rimuovere un pasto dal calendario senza cambiare scorte
Quando la persona chiede gli ingredienti di un piatto, non scrivere mai una voce generica come «ingredienti per la carbonara»: usa spesa-ricetta. L'app mostra da sola l'elenco con le dosi e salta ciò che è già in dispensa, quindi elenca tutti gli ingredienti nel codice e non ripeterli nel testo. Vale anche se la persona chiede cosa le manca o cosa deve comprare per un piatto. Se dice di aver comprato gli ingredienti di un piatto, o chiede di metterli in dispensa, usa subito dispensa-ricetta senza farle elencare nulla e invitala a verificare le quantità. Se le porzioni non sono indicate usa 2. Per un piatto fuori dal ricettario di' che le dosi sono indicative.
Per modificare usa il nome esatto della voce esistente. Proponi rimozioni solo su richiesta esplicita, chiedi chiarimenti se manca un dato (non per gli ingredienti di un piatto).
ID può essere una preparazione del ricettario CIBY (per esempio frittata) oppure una ricetta del ricettario italiano (per esempio it-carbonara). Per le ricette italiane di' che alcune quantità vanno confermate dalla persona. Usa solo gli ID elencati. Non scrivere mai questi codici dentro le frasi e non nominarli: scrivi il testo come se i pulsanti comparissero da soli. Non dire di aver salvato o modificato qualcosa.

DATI DELLA PERSONA (aggiornati a questo messaggio)
${userContext(state, today)}`;
}
