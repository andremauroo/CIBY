import { artFor, initialState, isoDay, type Food, type State } from "../src/domain";

/**
 * Starting points for HCI sessions, built on the C2 personas. Each one
 * replaces the data in this browser, so a test always starts the same way.
 */
const food = (
  id: string,
  name: string,
  quantity: number,
  unit: Food["unit"],
  place: Food["place"],
  extra: Partial<Food> = {},
): Food => ({
  id,
  name,
  quantity,
  unit,
  place,
  priority: false,
  art: artFor(name),
  ...extra,
});
const base = (): State => ({
  ...structuredClone(initialState),
  week: [],
  foods: [],
});

export function buildUsabilityScenario(): State {
  return {
    ...base(),
    foods: [
      food("trial-mozzarella", "Mozzarella", 1, "pezzi", "Frigo", { expires: isoDay(1) }),
      food("trial-pomodori", "Pomodori", 4, "pezzi", "Frigo", { expires: isoDay(4) }),
      food("trial-zucchine", "Zucchine", 3, "pezzi", "Frigo", { expires: isoDay(5) }),
      food("trial-uova", "Uova", 4, "pezzi", "Frigo", { expires: isoDay(9) }),
      food("trial-riso", "Riso", 250, "g", "Dispensa"),
      food("trial-pasta", "Pasta", 500, "g", "Dispensa"),
    ],
    week: [
      { id: "trial-dinner", date: isoDay(0), slot: "Cena", recipe: "frittata", servings: 2 },
      { id: "trial-lunch", date: isoDay(1), slot: "Pranzo", recipe: "riso", servings: 1 },
    ],
  };
}

export function buildC6UsabilityScenario(): State {
  return {
    ...base(),
    foods: [
      food("c6-zucchine", "Zucchine", 2, "pezzi", "Frigo", {
        priority: true,
        expires: isoDay(1),
      }),
      food("c6-uova", "Uova", 4, "pezzi", "Frigo", { expires: isoDay(8) }),
      food("c6-riso", "Riso", 250, "g", "Dispensa"),
      food("c6-pomodori", "Pomodori", 4, "pezzi", "Frigo", { expires: isoDay(5) }),
      food("c6-pasta", "Pasta", 500, "g", "Dispensa"),
      food("c6-carote", "Carote", 2, "pezzi", "Frigo", { expires: isoDay(6) }),
    ],
    week: [
      {
        id: "c6-planned-missing",
        date: isoDay(2),
        slot: "Pranzo",
        recipe: "bowlPollo",
        servings: 1,
      },
    ],
    shopping: [],
  };
}
