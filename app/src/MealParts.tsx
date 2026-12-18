import { asset } from "./components";
import {
  artFor,
  formatAmount,
  mealInfo,
  mealNeeds,
  planImpact,
  stockOf,
  type Food,
  type RecipeRef,
} from "./domain";

/**
 * Ingredients of a planned meal: verified quantities (computed, compared with
 * the stock) and quantities that the person still has to confirm.
 */
export function MealNeedsList({
  recipe,
  servings,
  foods,
}: {
  recipe: RecipeRef;
  servings: number;
  foods: Food[];
}) {
  const lines = mealNeeds(recipe, servings);
  const verified = lines.filter((l) => l.verified);
  const open = lines.filter((l) => !l.verified);
  return (
    <div className="meal-needs">
      {verified.length > 0 && (
        <ul className="compare-ingredients">
          {verified.map((l, i) => {
            const have = stockOf(foods, l.key!);
            const ok = have >= l.amount!;
            return (
              <li key={i} className={ok ? "ok" : "missing"}>
                <span aria-hidden="true">{ok ? "✓" : "!"}</span>
                <img
                  className="pantry-mini"
                  alt=""
                  src={asset(artFor(l.name))}
                />
                {l.name}: {formatAmount(l.amount!, l.unit!)}
                <small>
                  {ok
                    ? ` · ne hai ${formatAmount(have, l.unit!)}`
                    : ` · ne mancano ${formatAmount(l.amount! - have, l.unit!)}`}
                </small>
              </li>
            );
          })}
        </ul>
      )}
      {open.length > 0 && (
        <details className="meal-confirm">
          <summary>
            {open.length === 1
              ? "1 quantità da confermare"
              : `${open.length} quantità da confermare`}
          </summary>
          <ul>
            {open.map((l, i) => (
              <li key={i}>
                <img
                  className="pantry-mini"
                  alt=""
                  src={asset(artFor(l.name))}
                />
                <strong>{l.name}</strong> · {l.measure}
                <small> · {l.reason}</small>
              </li>
            ))}
          </ul>
          <p className="footnote">
            Queste quantità non vengono sottratte dalle scorte: controllale tu
            e, se serve, aggiorna la dispensa.
          </p>
        </details>
      )}
    </div>
  );
}

/** Text of the "ho cucinato" confirmation: what changes and what does not. */
export function CookSummary({
  recipe,
  servings,
}: {
  recipe: RecipeRef;
  servings: number;
}) {
  const lines = mealNeeds(recipe, servings);
  const verified = lines.filter((l) => l.verified);
  const open = lines.filter((l) => !l.verified && l.key);
  return (
    <div className="cook-summary">
      <p>
        {mealInfo(recipe).title},{" "}
        {servings === 1 ? "1 porzione" : `${servings} porzioni`}.{" "}
        {verified.length
          ? "Verranno sottratte dalle scorte:"
          : "Nessuna quantità verificata da sottrarre."}
      </p>
      {verified.length > 0 && (
        <ul>
          {verified.map((l, i) => (
            <li key={i}>
              {l.name}: {formatAmount(l.amount!, l.unit!)}
            </li>
          ))}
        </ul>
      )}
      {open.length > 0 && (
        <p className="footnote">
          Non sottratte, da aggiornare a mano se le hai usate:{" "}
          {open.map((l) => l.name).join(", ")}.
        </p>
      )}
    </div>
  );
}

/**
 * Before/after of a calendar change: what is assigned, what is left without
 * a destination, what must be bought. Shown before confirming.
 */
export function ImpactSummary({
  rows,
}: {
  rows: ReturnType<typeof planImpact>;
}) {
  if (!rows.length)
    return (
      <p className="impact-none">
        <span aria-hidden="true">=</span> Nessuna differenza per scorte e
        acquisti: cambia solo il calendario.
      </p>
    );
  const fmt = (q: number, unit: Food["unit"]) =>
    q ? formatAmount(q, unit) : "—";
  return (
    <div className="impact-table" role="table" aria-label="Prima e dopo">
      <div className="impact-row head" role="row">
        <span role="columnheader">Alimento</span>
        <span role="columnheader">Assegnato</span>
        <span role="columnheader">Senza pasto</span>
        <span role="columnheader">Da comprare</span>
      </div>
      {rows.map((r) => (
        <div className="impact-row" role="row" key={r.key}>
          <span role="cell">
            <strong>{r.label}</strong>
          </span>
          {(["assigned", "free", "missing"] as const).map((field) => {
            const [from, to] = r[field];
            const changed = from !== to;
            return (
              <span
                role="cell"
                key={field}
                className={
                  changed
                    ? field === "missing" && to > from
                      ? "worse"
                      : field === "missing" && to < from
                        ? "better"
                        : "changed"
                    : ""
                }
              >
                {changed ? (
                  <>
                    <s aria-label={`prima ${fmt(from, r.unit)}`}>
                      {fmt(from, r.unit)}
                    </s>{" "}
                    <span aria-hidden="true">→</span>{" "}
                    <b aria-label={`dopo ${fmt(to, r.unit)}`}>
                      {fmt(to, r.unit)}
                    </b>
                  </>
                ) : (
                  fmt(to, r.unit)
                )}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * The same facts in the same place on every recipe card: time, effort,
 * what is missing, quantities to confirm. Each state has text and an icon.
 */
export function RecipeFacts({
  time,
  effort,
  missing,
  toConfirm = 0,
  uses,
  inline = false,
}: {
  /** Inside a button only phrasing content is allowed: render spans. */
  inline?: boolean;
  time: number | null;
  effort?: string;
  missing: string[];
  toConfirm?: number;
  /** The ingredient the person started from, when the recipe uses it. */
  uses?: string | null;
}) {
  const List = inline ? "span" : "ul";
  const Item = inline ? "span" : "li";
  return (
    <List className="recipe-facts">
      <Item className="fact-time">
        <span aria-hidden="true">⏱</span>
        {time === null ? "Tempo non indicato" : `${time} min`}
      </Item>
      {effort && (
        <Item className="fact-effort">
          <span aria-hidden="true">🍳</span>
          {effort}
        </Item>
      )}
      {uses && (
        <Item className="fact-uses">
          <span aria-hidden="true">★</span>
          Usa {uses.toLowerCase()}
        </Item>
      )}
      {(!!missing.length || !toConfirm) && (
        <Item className={missing.length ? "fact-missing" : "fact-ok"}>
          <span aria-hidden="true">{missing.length ? "!" : "✓"}</span>
          {missing.length
            ? `Manca: ${missing.join(", ").toLowerCase()}`
            : "Tutto in dispensa"}
        </Item>
      )}
      {toConfirm > 0 && (
        <Item className="fact-confirm">
          <span aria-hidden="true">?</span>
          {toConfirm === 1
            ? "1 dose da confermare"
            : `${toConfirm} dosi da confermare`}
        </Item>
      )}
    </List>
  );
}
