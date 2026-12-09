import { useState } from "react";
import { Modal, Button, asset } from "./components";
import {
  dishArt,
  isoDay,
  mealInfo,
  occasionLabel,
  recipeFacts,
  canonical,
  upcomingMeals,
  type MealSlot,
  type WeekMeal,
} from "./domain";
import { MealNeedsList, RecipeFacts } from "./MealParts";
import {
  catalogMeals,
  catalogSearch,
  recognizedFoods,
  ingredientMatches,
  type CatalogMeal,
} from "./catalog";
import type { Food } from "./domain";
import "./catalog.css";
export default function RecipeCatalog({
  onClose,
  onSelect,
  foods,
  initialId = null,
  initialQuery = "",
  favoriteIds,
  onToggleFavorite,
  onAddIngredients,
  onOpenShopping,
  week = [],
  planTarget = null,
  onPlan,
  initialFilter = "Tutte",
  maxTime = 30,
  onMaxTimeChange,
  onRemember,
  onCompare,
}: {
  initialFilter?: string;
  /** Time limit shared with the comparison; 30 means no limit. */
  maxTime?: number;
  onMaxTimeChange?: (minutes: number) => void;
  /** Keep search and filter for the next time the recipe book is opened. */
  onRemember?: (query: string, filter: string) => void;
  /** Compare computable preparations that use this ingredient. */
  onCompare?: (focus: { key: string; name: string }) => void;
  onClose: () => void;
  /** Use this recipe for the next meal of the calendar. */
  onSelect: (meal: CatalogMeal, servings: number) => void;
  week?: WeekMeal[];
  /** Occasion picked in the week view, preselected for planning. */
  planTarget?: { date: string; slot: MealSlot } | null;
  onPlan?: (
    meal: CatalogMeal,
    date: string,
    slot: MealSlot,
    servings: number,
  ) => void;
  foods: Food[];
  initialId?: string | null;
  initialQuery?: string;
  favoriteIds: string[];
  onToggleFavorite: (id: string) => void;
  onOpenShopping: () => void;
  onAddIngredients: (
    ingredients: { name: string; measure: string }[],
    meal: CatalogMeal,
  ) => void;
}) {
  const [query, setQueryState] = useState(initialQuery);
  const [filter, setFilterState] = useState(initialFilter);
  const setQuery = (value: string) => {
    setQueryState(value);
    onRemember?.(value, filter);
  };
  const setFilter = (value: string) => {
    setFilterState(value);
    onRemember?.(query, value);
  };
  const focusKey = canonical(query);
  const [selected, setSelected] = useState<string | null>(initialId);
  const [selection, setSelection] = useState<number[] | null>(null);
  const [feedback, setFeedback] = useState("");
  const [servings, setServings] = useState(2);
  const upcoming = upcomingMeals(week);
  const occasions = Array.from({ length: 7 }, (_, i) => isoDay(i)).flatMap(
    (date) =>
      (["Pranzo", "Cena"] as MealSlot[]).map((slot) => ({
        value: `${date}|${slot}`,
        date,
        slot,
        taken: upcoming.find((m) => m.date === date && m.slot === slot),
      })),
  );
  const [occasion, setOccasion] = useState(
    planTarget
      ? `${planTarget.date}|${planTarget.slot}`
      : (occasions.find((o) => !o.taken) || occasions[0]).value,
  );
  const chosen = occasions.find((o) => o.value === occasion) || occasions[0];
  const meal = catalogMeals.find((m) => m.id === selected);
  const ingredients = meal ? ingredientMatches(meal, foods) : [];
  const checked =
    selection ??
    ingredients.flatMap((i, index) => (i.recognized ? [] : [index]));
  const visible = [...catalogMeals]
    .filter(
      (m) =>
        catalogSearch(m, query) &&
        (filter !== "Preferite" || favoriteIds.includes(m.id)) &&
        (filter !== "Dalla dispensa" || recognizedFoods(m, foods).length > 0) &&
        (maxTime >= 30 || (m.minutes !== null && m.minutes <= maxTime)),
    )
    .sort(
      (a, b) =>
        recognizedFoods(b, foods).length - recognizedFoods(a, foods).length,
    );
  function openMeal(id: string | null) {
    setSelected(id);
    setSelection(null);
    setFeedback("");
  }
  return (
    <Modal title={meal ? meal.title : "Un primo ricettario"} onClose={onClose}>
      {meal ? (
        <>
          <div className="catalog-detail-actions">
            <button className="text-button" onClick={() => openMeal(null)}>
              Torna alle ricette
            </button>
            <button
              className="favorite-button"
              aria-pressed={favoriteIds.includes(meal.id)}
              onClick={() => onToggleFavorite(meal.id)}
            >
              <span aria-hidden="true">
                {favoriteIds.includes(meal.id) ? "♥" : "♡"}
              </span>
              {favoriteIds.includes(meal.id) ? "Salvata" : "Salva ricetta"}
            </button>
          </div>
          <p className="catalog-notice">
            Sintesi CIBY in italiano · Dosi della fonte per {meal.servingsLabel}
            {" persone"}. Le quantità non vengono adattate automaticamente.{" "}
            {meal.minutes === null
              ? "Tempo non disponibile."
              : `Preparazione e cottura: circa ${meal.minutes} min.`}{" "}
            {meal.timingNote}
          </p>
          <section className="catalog-plan" aria-labelledby="plan-title">
            <h3 id="plan-title">Mettila in programma</h3>
            <p className="footnote">
              Le dosi della fonte (
              {meal.servingsLabel || "porzioni non indicate"}) sono riportate
              alle tue porzioni quando la quantità è numerica e l’alimento è
              tracciato. Le altre restano da confermare e non vengono mai
              sottratte dalle scorte.
            </p>
            <div className="segmented" role="group" aria-label="Porzioni">
              {[1, 2].map((n) => (
                <button
                  key={n}
                  aria-pressed={servings === n}
                  onClick={() => setServings(n)}
                >
                  {n === 1 ? "Solo per me" : "Per due"}
                </button>
              ))}
            </div>
            <MealNeedsList
              recipe={`catalog:${meal.id}`}
              servings={servings}
              foods={foods}
            />
            {onPlan && (
              <>
                <label className="catalog-occasion">
                  Occasione
                  <select
                    value={chosen.value}
                    onChange={(e) => setOccasion(e.target.value)}
                  >
                    {occasions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {occasionLabel(o)}
                        {o.taken
                          ? ` · sostituisce ${mealInfo(o.taken.recipe).title}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  onClick={() =>
                    onPlan(meal, chosen.date, chosen.slot, servings)
                  }
                >
                  Metti in programma
                </Button>
              </>
            )}
            <Button secondary onClick={() => onSelect(meal, servings)}>
              Scegli per il prossimo pasto
            </Button>
          </section>
          <section
            className="ingredient-review"
            aria-labelledby="ingredients-title"
          >
            <h3 id="ingredients-title">Ingredienti e dispensa</h3>
            <p className="footnote">
              Confronto i nomi, non le quantità. Controlla dosi e varianti anche
              per gli alimenti riconosciuti.
            </p>
            <p className="ingredient-selection-hint">
              Seleziona cosa mettere nella lista della spesa.
            </p>
            <ul className="ingredient-checklist">
              {ingredients.map((i, index) => (
                <li key={index}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked.includes(index)}
                      onChange={() => {
                        setSelection(
                          checked.includes(index)
                            ? checked.filter((n) => n !== index)
                            : [...checked, index],
                        );
                        setFeedback("");
                      }}
                    />
                    <span>
                      <strong>{i.label}</strong>
                      <small>
                        {i.measure || "Quantità non indicata"}
                        {i.label.toLowerCase() !== i.name.toLowerCase()
                          ? ` · ${i.name}`
                          : ""}
                      </small>
                      <span
                        className={`ingredient-stock ${i.recognized ? "recognized" : "unrecognized"}`}
                      >
                        {i.recognized
                          ? `Riconosciuto: ${i.foods.map((f) => `${f.name} ${f.quantity} ${f.unit}`).join(", ")}`
                          : "Non riconosciuto in dispensa"}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <Button
              secondary
              disabled={!checked.length}
              onClick={() => {
                onAddIngredients(
                  ingredients
                    .filter((_, index) => checked.includes(index))
                    .map((i) => ({ name: i.label, measure: i.measure })),
                  meal,
                );
                setSelection([]);
                setFeedback(
                  "Lista della spesa aggiornata. La trovi in Dispensa; le scorte non sono cambiate.",
                );
              }}
            >
              Aggiungi alla spesa{checked.length ? ` (${checked.length})` : ""}
            </Button>
            <p className="catalog-feedback" role="status">
              {feedback}
            </p>
            <button className="text-button" onClick={onOpenShopping}>
              Apri lista della spesa
            </button>
          </section>
          <h3 className="catalog-heading">Preparazione</h3>
          <p className="recipe-instructions">{meal.instructions}</p>
          <a
            className="catalog-source"
            href={/^https?:\/\//.test(meal.sourceUrl) ? meal.sourceUrl : "#"}
            target="_blank"
            rel="noreferrer"
          >
            Preparazione completa su {meal.sourceName}
          </a>
        </>
      ) : (
        <>
          <p className="catalog-notice">
            {catalogMeals.length} ricette di cucina italiana selezionate da
            GialloZafferano, Cucchiaio d’Argento e La Cucina Italiana. Salva le
            preferite e controlla cosa hai già. Ogni scheda include una sintesi
            CIBY e il link alla fonte.
          </p>
          <div className="filters catalog-filters" aria-label="Filtra ricette">
            {["Tutte", "Dalla dispensa", "Preferite"].map((value) => (
              <button
                key={value}
                aria-pressed={filter === value}
                className={filter === value ? "selected" : ""}
                onClick={() => setFilter(value)}
              >
                {value}
                {value === "Preferite" ? ` (${favoriteIds.length})` : ""}
              </button>
            ))}
          </div>
          {onMaxTimeChange && (
            <div
              className="segmented catalog-time"
              role="group"
              aria-label="Tempo disponibile"
            >
              {[15, 20, 30].map((n) => (
                <button
                  key={n}
                  aria-pressed={n === 30 ? maxTime >= 30 : maxTime === n}
                  onClick={() => onMaxTimeChange(n)}
                >
                  {n === 30 ? "Qualsiasi tempo" : `Entro ${n} min`}
                </button>
              ))}
            </div>
          )}
          <label className="catalog-search">
            Cerca per titolo o ingrediente
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Per esempio pasta, tomato…"
            />
          </label>
          {focusKey && onCompare && (
            <button
              className="catalog-compare"
              onClick={() => onCompare({ key: focusKey, name: query.trim() })}
            >
              <span aria-hidden="true">⇄</span>
              <span>
                <strong>
                  Confronta preparazioni con {query.trim().toLowerCase()}
                </strong>
                <small>
                  Quantità calcolate sulle tue scorte
                  {maxTime < 30 ? `, entro ${maxTime} minuti` : ""}
                </small>
              </span>
            </button>
          )}
          <p className="catalog-results" role="status">
            {visible.length} ricette
            {maxTime < 30 ? ` entro ${maxTime} minuti` : ""}
            {filter === "Dalla dispensa"
              ? " con almeno un ingrediente riconosciuto"
              : ""}
          </p>
          <div className="catalog-list">
            {visible.map((m) => {
              const recognized = recognizedFoods(m, foods);
              return (
                <button
                  className="recipe-option with-dish"
                  onClick={() => openMeal(m.id)}
                  key={m.id}
                >
                  <img className="dish" src={asset(dishArt(m.title))} alt="" />
                  <strong>{m.title}</strong>
                  {favoriteIds.includes(m.id) && (
                    <span className="catalog-saved">
                      Salvata tra le preferite
                    </span>
                  )}
                  {(() => {
                    const f = recipeFacts(`catalog:${m.id}`, 2, foods);
                    return (
                      <RecipeFacts
                        inline
                        time={f.time}
                        missing={f.missing}
                        toConfirm={f.toConfirm}
                        uses={
                          focusKey && f.keys.includes(focusKey)
                            ? query.trim()
                            : null
                        }
                      />
                    );
                  })()}
                  <small>
                    {m.ingredients.length} ingredienti · {m.region} ·{" "}
                    {m.sourceName}
                  </small>
                  <small>
                    {recognized.length
                      ? `Riconosco in dispensa: ${recognized.join(", ")}`
                      : "Ingredienti da verificare"}
                  </small>
                </button>
              );
            })}
          </div>
          {!visible.length && (
            <div className="catalog-empty">
              <h3>
                {filter === "Preferite" && !favoriteIds.length
                  ? "Le tue ricette, a portata di mano."
                  : "Nessuna ricetta trovata."}
              </h3>
              <p>
                {filter === "Preferite" && !favoriteIds.length
                  ? "Apri una ricetta e tocca Salva ricetta per ritrovarla qui."
                  : "Prova un altro ingrediente o cambia filtro. Il ricettario contiene ancora poche ricette."}
              </p>
              <div className="compare-relax">
                {maxTime < 30 && onMaxTimeChange && (
                  <Button secondary onClick={() => onMaxTimeChange(30)}>
                    Togli il limite di {maxTime} minuti
                  </Button>
                )}
                {focusKey && onCompare && (
                  <Button
                    secondary
                    onClick={() =>
                      onCompare({ key: focusKey, name: query.trim() })
                    }
                  >
                    Confronta le preparazioni CIBY con{" "}
                    {query.trim().toLowerCase()}
                  </Button>
                )}
              </div>
              <button
                className="text-button"
                onClick={() => {
                  setFilterState("Tutte");
                  setQueryState("");
                  onRemember?.("", "Tutte");
                }}
              >
                Mostra tutte le ricette
              </button>
            </div>
          )}
          <p className="footnote">
            Le sintesi sono scritte per CIBY. Le fonti riportano le preparazioni
            complete; tempi e dosi si riferiscono alla versione indicata, senza
            conversioni automatiche.
          </p>
        </>
      )}
    </Modal>
  );
}
