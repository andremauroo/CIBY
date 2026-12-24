import { test, expect } from "@playwright/test";
test("Fridgy gestisce dispensa, spesa e pasti solo dopo conferma", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Fridgy", exact: true }).click();
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("ciby-v1")!));
  async function propose(text: string, pattern: RegExp) {
    const before = await state();
    await page.getByLabel("Messaggio per Fridgy").fill(text);
    await page.getByLabel("Invia messaggio").click();
    const action = page
      .locator(".message-actions")
      .last()
      .getByRole("button", { name: pattern });
    await expect(action).toBeEnabled();
    expect(await state()).toEqual(before);
    await action.click();
    await expect(action).toBeDisabled();
  }
  await propose("Aggiungi 2 mele in dispensa", /Aggiungi Mele/);
  await page.getByRole("button", { name: "Annulla", exact: true }).click();
  expect((await state()).foods.some((f: any) => f.name === "Mele")).toBe(false);
  await page.getByRole("button", { name: /Aggiungi Mele/ }).click();
  await propose("Togli 1 mela dalla dispensa", /Togli 1 pezzo/);
  expect((await state()).foods.at(-1).quantity).toBe(1);
  await propose("Aggiungi latte alla lista della spesa", /Aggiungi Latte/);
  expect((await state()).shopping[0].name).toBe("Latte");
  await propose("Rimuovi il latte dalla spesa", /Togli Latte/);
  expect((await state()).shopping).toHaveLength(0);
  await propose(
    "Programma la caprese domani a pranzo per due",
    /Programma Caprese/,
  );
  expect((await state()).week.at(-1).servings).toBe(2);
  await propose("Togli il pranzo di domani", /Togli Caprese/);
  await page.reload();
  expect((await state()).week).toHaveLength(1);
  expect((await state()).foods.at(-1).quantity).toBe(1);
});

test("gli ingredienti di una ricetta entrano uno per uno nella spesa", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Fridgy", exact: true }).click();
  await page
    .getByLabel("Messaggio per Fridgy")
    .fill("Aggiungi alla lista spesa gli alimenti per preparare la carbonara");
  await page.getByLabel("Invia messaggio").click();
  const details = page.locator(".edit-details").last();
  await expect(details.locator("li")).toContainText(["Guanciale", "Pecorino"]);
  // The pantry already covers these: they are named, not bought again.
  await expect(details).toContainText("Hai già in dispensa: Spaghetti, Uova");
  await details.getByRole("button", { name: /alla spesa/ }).click();
  await expect(details.getByRole("button", { name: /^Fatto/ })).toBeDisabled();
  await expect(details.locator("li")).toContainText(["Guanciale", "Pecorino"]);
  const names = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("ciby-v1")!).shopping.map(
      (i: { name: string }) => i.name,
    ),
  );
  expect(names).toContain("Guanciale");
  expect(names.join()).not.toMatch(/alimenti|ingredienti/i);
  await page.getByRole("button", { name: "Annulla", exact: true }).click();
  await expect(
    details.getByRole("button", { name: "Aggiungi 3 ingredienti alla spesa" }),
  ).toBeEnabled();
  // The person can still ask for everything.
  await details.getByRole("button", { name: /anche quelli che hai/ }).click();
  await expect(details.locator("li")).toHaveCount(5);
  await expect(
    details.getByRole("button", {
      name: "Fatto · Aggiungi 5 ingredienti alla spesa",
    }),
  ).toBeDisabled();
});
