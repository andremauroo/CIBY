import { describe, it, expect } from "vitest";
const files = import.meta.glob("/public/assets/*.webp");
import { localCommand, previewEdit } from "./commands";
import { parseReply } from "./fridgy";
import { catalogMeals } from "./catalog";
import {
  artFor,
  initialState,
  ingredients,
  dishArt,
  recipes,
  isoDay,
} from "./domain";

describe("Azioni di Fridgy", () => {
  it("interpreta le richieste di calendario", () => {
    expect(
      localCommand("Programma la caprese domani a pranzo per due")?.actions[0],
    ).toEqual({
      type: "settimana",
      id: "caprese",
      slot: "Pranzo",
      servings: 2,
      date: isoDay(1),
    });
    expect(localCommand("Rimuovi la cena di oggi")?.actions[0]).toEqual({
      type: "togli-pasto",
      slot: "Cena",
      date: isoDay(),
    });
  });
  it("valida i comandi AI senza applicarli", () => {
    const { actions } = parseReply(
      "[[dispensa:Latte:0,5:l:Frigo]][[togli-spesa:Pane]][[togli-dispensa:Riso:0.1:kg]][[togli-pasto:1:Cena]][[dispensa:Pane:-2:g:Frigo]][[togli-pasto:9:Cena]][[togli-dispensa:Riso:5:sacchi]]",
    );
    expect(actions).toHaveLength(4);
    expect(actions[0]).toMatchObject({
      name: "Latte",
      quantity: 0.5,
      unit: "l",
    });
    const a = actions[2];
    if (a.type !== "togli-dispensa") throw Error();
    expect(
      previewEdit(initialState, a)
        .apply?.()
        .foods.find((f) => f.name === "Riso")?.quantity,
    ).toBe(150);
    expect(initialState.foods.find((f) => f.name === "Riso")?.quantity).toBe(
      250,
    );
  });
  it("blocca rimozioni ambigue, unità incompatibili e quantità eccessive", () => {
    const state = {
      ...initialState,
      foods: [...initialState.foods, initialState.foods[0]],
    };
    expect(
      previewEdit(state, { type: "togli-dispensa", name: "zucchine" }).apply,
    ).toBeUndefined();
    for (const unit of ["pezzi", "g"] as const)
      expect(
        previewEdit(state, {
          type: "togli-dispensa",
          name: "riso",
          amount: { quantity: 500, unit },
        }).apply,
      ).toBeUndefined();
  });
});
it("copre ogni ricetta e ingrediente con un file locale", () => {
  const dishes = [
    ...new Set(
      [...catalogMeals, ...Object.values(recipes)].map((r) => r.title),
    ),
  ];
  const foods = [
    ...catalogMeals.flatMap((m) => m.ingredients.map((i) => i.name)),
    ...Object.values(ingredients).map((i) => i.label),
  ];
  expect(new Set(dishes.map(dishArt)).size).toBe(dishes.length);
  for (const name of foods) expect(artFor(name), name).not.toBe("basket.webp");
  for (const file of [...foods.map(artFor), ...dishes.map(dishArt)])
    expect(Object.hasOwn(files, "/public/assets/" + file), file).toBe(true);
});
