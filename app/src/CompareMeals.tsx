import { useState, type ReactNode } from "react";
import { Button, FoodImage, Modal } from "./components";
import { RecipeFacts } from "./MealParts";
import {
  compareOptions,
  dishArt,
  type Food,
  type RecipeRef,
  type RecipeId,
} from "./domain";

export type Focus = { key: string; name: string } | null;

/**
 * B02/B03: confront feasible preparations with postponing the current meal.
 * The constraints the person chose (starting ingredient, time) stay visible
 * at the top; nothing changes until a choice is confirmed.
 */
export default function CompareMeals({
  foods,
  current,
  initialServings,
  onChoose,
  onPostpone,
  onClose,
  title = "Confronta le opzioni",
  intro = "Adattare o rinviare? Vedi cosa serve per ogni preparazione prima di scegliere. Le scorte non cambiano finché non cucini.",
  chooseLabel = "Scegli questa",
  allowMissing = false,
  onCatalog,
  focus = null,
  onFocusChange,
  maxTime: controlledTime,
  onMaxTimeChange,
  impactFor,
}: {
  /** Offer the Italian catalog as an alternative source of recipes. */
  onCatalog?: () => void;
  allowMissing?: boolean;
  title?: string;
  intro?: string;
  chooseLabel?: string;
  foods: Food[];
  /** Recipe of the next meal of the calendar, if any. */
  current: RecipeRef | null;
  initialServings: number;
  onChoose: (id: RecipeId, servings: number) => void;
  onPostpone?: () => void;
  onClose: () => void;
  /** The food the person started from (T1 → T2). */
  focus?: Focus;
  onFocusChange?: (focus: Focus) => void;
  /** Time limit kept by the app, so it survives navigation. */
  maxTime?: number;
  onMaxTimeChange?: (minutes: number) => void;
  /** Before/after of the calendar for a choice; asks confirmation when given. */
  impactFor?: (id: RecipeId, servings: number) => ReactNode;
}) {
  const [servings, setServings] = useState(initialServings);
  const [ownTime, setOwnTime] = useState(30);
  const maxTime = controlledTime ?? ownTime;
  const setMaxTime = onMaxTimeChange ?? setOwnTime;
  const [vegOnly, setVegOnly] = useState(false);
  const [pending, setPending] = useState<RecipeId | null>(null);
  const timeOk = (time: number) => maxTime >= 30 || time <= maxTime;
  const options = compareOptions(foods, servings)
    .filter((o) => !vegOnly || o.veg)
    .map((o) => ({
      ...o,
      usesFocus: !!focus && o.items.some((i) => i.key === focus.key),
    }))
    .sort(
      (a, b) =>
        Number(b.usesFocus) - Number(a.usesFocus) ||
        Number(b.ok) - Number(a.ok) ||
        b.usesSoon.length - a.usesSoon.length ||
        a.time - b.time,
    );
  const feasible = options.filter((o) => o.ok);
  const blocked = options.filter((o) => !o.ok);
  const matching = feasible.filter(
    (o) => timeOk(o.time) && (!focus || o.usesFocus),
  );

  function choose(id: RecipeId) {
    if (impactFor && (id !== current || servings !== initialServings))
      setPending(id);
    else onChoose(id, servings);
  }

  function card(o: (typeof options)[number]) {
    const tooLong = !timeOk(o.time);
    return (
      <li
        key={o.id}
        className={`compare-card ${o.ok && !tooLong ? "feasible" : "blocked"} ${pending === o.id ? "pending" : ""}`}
      >
        <div className="compare-head">
          <FoodImage file={dishArt(o.title)} size={44} />
          <div className="compare-title">
            <strong>{o.title}</strong>
            <small>{o.steps.length} passaggi</small>
          </div>
          {current === o.id && (
            <span className="pill">
              <span aria-hidden="true">● </span>Previsto
            </span>
          )}
        </div>
        <RecipeFacts
          time={o.time}
          effort={o.effort}
          missing={o.items.filter((i) => !i.ok).map((i) => i.name)}
          uses={o.usesFocus ? focus!.name : null}
        />
        <ul className="compare-ingredients">
          {o.items.map((i) => (
            <li key={i.key} className={i.ok ? "ok" : "missing"}>
              <span aria-hidden="true">{i.ok ? "✓" : "!"}</span>
              {i.name}: {i.need} {i.unit}
              <small>
                {i.ok
                  ? ` · ne hai ${i.have}`
                  : ` · ne mancano ${i.need - i.have}`}
              </small>
            </li>
          ))}
        </ul>
        {o.usesSoon.length > 0 && (
          <p className="compare-soon">
            <span aria-hidden="true">★ </span>Usa per primi:{" "}
            {o.usesSoon.join(", ")}
          </p>
        )}
        {tooLong && (
          <p className="compare-warn">
            <span aria-hidden="true">⏱ </span>Supera i {maxTime} minuti che hai
            indicato.
          </p>
        )}
        {pending === o.id && impactFor ? (
          <section className="compare-impact" aria-label="Prima di cambiare">
            <h3>Prima di cambiare</h3>
            <p className="footnote">
              Così cambiano gli ingredienti assegnati ai pasti, quelli che
              restano senza un pasto e gli acquisti.
            </p>
            {impactFor(o.id, servings)}
            <div className="button-pair">
              <Button onClick={() => onChoose(o.id, servings)}>
                Conferma il cambio
              </Button>
              <Button secondary onClick={() => setPending(null)}>
                Indietro
              </Button>
            </div>
          </section>
        ) : (
          <Button
            secondary={current === o.id || !o.ok}
            disabled={(!o.ok && !allowMissing) || tooLong}
            onClick={() => choose(o.id)}
          >
            {!o.ok
              ? allowMissing && !tooLong
                ? "Pianifica: il resto è da comprare"
                : "Ingredienti insufficienti"
              : tooLong
                ? "Tempo insufficiente"
                : current === o.id
                  ? `Tieni, per ${servings === 1 ? "una persona" : "due"}`
                  : chooseLabel}
          </Button>
        )}
      </li>
    );
  }
  return (
    <Modal title={title} onClose={onClose}>
      <p className="compare-intro">{intro}</p>
      <section className="constraint-bar" aria-label="I tuoi vincoli">
        {focus && (
          <div className="constraint">
            <span>
              <span aria-hidden="true">★ </span>Parti da{" "}
              <strong>{focus.name}</strong>
            </span>
            {onFocusChange && (
              <button
                className="constraint-clear"
                aria-label={`Togli ${focus.name} dai vincoli`}
                onClick={() => onFocusChange(null)}
              >
                ×
              </button>
            )}
          </div>
        )}
        <div className="segmented" role="group" aria-label="Tempo disponibile">
          {[15, 20, 30].map((n) => (
            <button
              key={n}
              aria-pressed={maxTime === n}
              onClick={() => setMaxTime(n)}
            >
              {n === 30 ? "30+ min" : `${n} min`}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Porzioni">
          {[1, 2].map((n) => (
            <button
              key={n}
              aria-pressed={servings === n}
              onClick={() => {
                setServings(n);
                setPending(null);
              }}
            >
              {n === 1 ? "Solo per me" : "Per due"}
            </button>
          ))}
        </div>
        <label className="compare-veg">
          <input
            type="checkbox"
            checked={vegOnly}
            onChange={(e) => setVegOnly(e.target.checked)}
          />
          <span>
            Solo senza carne e pesce
            <small>Dagli ingredienti elencati: verifica sempre.</small>
          </span>
        </label>
      </section>
      <p className="compare-count" role="status">
        {matching.length}{" "}
        {matching.length === 1
          ? "preparazione possibile"
          : "preparazioni possibili"}
        {focus ? ` con ${focus.name.toLowerCase()}` : ""}
        {maxTime < 30 ? ` entro ${maxTime} minuti` : ""}, con le scorte di ora
      </p>
      {matching.length === 0 && (
        <section className="compare-empty" aria-label="Nessun risultato">
          <p>
            <strong>
              <span aria-hidden="true">∅ </span>Nessuna preparazione rispetta
              tutti i vincoli.
            </strong>{" "}
            Puoi allentarne uno senza ricominciare:
          </p>
          <div className="compare-relax">
            {maxTime < 30 && (
              <Button secondary onClick={() => setMaxTime(30)}>
                Togli il limite di {maxTime} minuti
              </Button>
            )}
            {focus && onFocusChange && (
              <Button secondary onClick={() => onFocusChange(null)}>
                Anche senza {focus.name.toLowerCase()}
              </Button>
            )}
            {servings === 2 && (
              <Button secondary onClick={() => setServings(1)}>
                Prova per una persona
              </Button>
            )}
            {vegOnly && (
              <Button secondary onClick={() => setVegOnly(false)}>
                Includi carne e pesce
              </Button>
            )}
            {onCatalog && (
              <Button secondary onClick={onCatalog}>
                Cerca nel ricettario italiano
              </Button>
            )}
          </div>
        </section>
      )}
      <ul className="compare-list">
        {feasible.map(card)}
        {current && onPostpone && (
          <li className="compare-card postpone">
            <div className="compare-head">
              <div>
                <strong>Rinvia il pasto previsto</strong>
                <small>Scegli un’altra occasione della settimana</small>
              </div>
            </div>
            <p className="footnote">
              Gli ingredienti restano in dispensa con una nuova occasione
              concreta. Vedrai cosa resta prima di confermare.
            </p>
            <Button secondary onClick={onPostpone}>
              Vai al rinvio
            </Button>
          </li>
        )}
      </ul>
      {blocked.length > 0 && (
        <details className="compare-more">
          <summary>
            {blocked.length === 1
              ? "1 preparazione a cui manca qualcosa"
              : `${blocked.length} preparazioni a cui manca qualcosa`}
          </summary>
          <ul className="compare-list">{blocked.map(card)}</ul>
        </details>
      )}
      {onCatalog && matching.length > 0 && (
        <Button secondary onClick={onCatalog}>
          Scegli dal ricettario italiano
        </Button>
      )}
      <p className="footnote">
        Preparazioni con quantità calcolate sulle tue scorte. Olio e sale da
        verificare.
      </p>
    </Modal>
  );
}
