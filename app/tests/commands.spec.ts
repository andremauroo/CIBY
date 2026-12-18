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
