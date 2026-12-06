import { test, expect } from "@playwright/test";

test("la prova riparte da Oggi e conserva dispensa e chat personali", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await page.getByRole("button", { name: "Usa 1 pezzo di Zucchine" }).click();
  const personal = await page.evaluate(() => ({
    state: localStorage.getItem("ciby-v1"),
    chat: localStorage.getItem("ciby-fridgy-chat"),
  }));
  await page.getByRole("button", { name: "Opzioni del prototipo" }).click();
  await page.getByRole("button", { name: "Avvia la prova" }).click();
  await expect(page.getByRole("heading", { name: "Cosa c’è di buono?" })).toBeVisible();
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  const zucchini = page.getByRole("button", { name: "Modifica Zucchine" });
  await expect(zucchini).toContainText("3 pezzi");
  await page.getByRole("button", { name: "Usa 1 pezzo di Zucchine" }).click();
  await expect(zucchini).toContainText("2 pezzi");
  await page.getByRole("button", { name: "Fridgy", exact: true }).click();
  await expect(page.getByRole("button", { name: "Attiva l’AI gratuita" })).toHaveCount(0);
  await page.getByRole("button", { name: "Solo per me" }).click();
  expect(await page.evaluate(() => ({
    state: localStorage.getItem("ciby-v1"),
    chat: localStorage.getItem("ciby-fridgy-chat"),
  }))).toEqual(personal);
  await page.getByRole("button", { name: "Ricomincia la prova" }).click();
  await expect(page.getByRole("heading", { name: "Cosa c’è di buono?" })).toBeVisible();
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await expect(zucchini).toContainText("3 pezzi");
  await page.getByRole("button", { name: "Esci dalla prova" }).click();
  await expect(page.getByRole("region", { name: "Sessione di prova" })).toHaveCount(0);
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await expect(zucchini).toContainText("1 pezzi");
});

test("1 · da Oggi al ricettario, una cena pianificata e i mancanti in Spesa", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pasti", exact: true }).click();
  await page.getByRole("button", { name: /Ricettario/ }).click();
  await page.getByLabel("Cerca per titolo o ingrediente").fill("carbonara");
  await page.getByRole("dialog").locator(".recipe-option").first().click();
  const occasion = page.locator(".catalog-occasion select");
  const tomorrowDinner = await occasion.evaluate(
    (select: HTMLSelectElement) =>
      [...select.options].find((o) => o.text.startsWith("Domani a cena"))!
        .value,
  );
  await occasion.selectOption(tomorrowDinner!);
  await page.getByRole("button", { name: "Metti in programma" }).click();
  // The calendar keeps the chosen day and links to the shopping list.
  await page.getByRole("button", { name: /^Domani,/ }).click();
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await page.getByRole("button", { name: "Pasti", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Domani,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".week-meal")).toContainText("carbonara");
  await page.getByRole("button", { name: /Vai alla spesa/ }).click();
  await expect(
    page.getByRole("heading", { name: "La prossima spesa." }),
  ).toBeVisible();
  // The recipe book reopens with the last search.
  await page.getByRole("button", { name: "Pasti", exact: true }).click();
  await page.getByRole("button", { name: /Ricettario/ }).click();
  await expect(page.getByLabel("Cerca per titolo o ingrediente")).toHaveValue(
    "carbonara",
  );
});

test("2 · dalla mozzarella a una cena entro 15 minuti, con i vincoli visibili", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ricette con Mozzarella" }).click();
  await page.getByRole("button", { name: "Entro 15 min" }).click();
  // No Italian recipe fits: relax a constraint without starting again.
  await expect(page.getByRole("dialog")).toContainText("Nessuna ricetta");
  await page
    .getByRole("button", {
      name: "Confronta le preparazioni CIBY con mozzarella",
    })
    .click();
  await expect(page.locator(".constraint")).toContainText("Mozzarella");
  await expect(
    page.getByRole("button", { name: "15 min", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const caprese = page.locator(".compare-card", { hasText: "Caprese" });
  await expect(caprese.locator(".fact-uses")).toContainText("Usa mozzarella");
  await expect(caprese.locator(".fact-time")).toContainText("5 min");
  await expect(page.locator(".compare-count")).toContainText(
    "con mozzarella entro 15 minuti",
  );
  await page
    .getByRole("button", { name: "Togli Mozzarella dai vincoli" })
    .click();
  await expect(page.locator(".constraint")).toHaveCount(0);
});

test("3 · cambiare ricetta mostra prima e dopo e si può annullare", async ({
  page,
}) => {
  await page.goto("/");
  const before = await page.evaluate(() => localStorage.getItem("ciby-v1"));
  await page
    .getByRole("button", { name: "Confronta opzioni", exact: true })
    .click();
  await page
    .locator(".compare-card", { hasText: "Pasta al pomodoro fresco" })
    .getByRole("button", { name: "Scegli questa" })
    .click();
  const impact = page.getByRole("table", { name: "Prima e dopo" });
  await expect(impact).toContainText("Zucchine");
  await expect(impact).toContainText("Pasta");
  expect(await page.evaluate(() => localStorage.getItem("ciby-v1"))).toBe(
    before,
  );
  await page.getByRole("button", { name: "Conferma il cambio" }).click();
  await expect(page.locator(".meal-card")).toContainText(
    "Pasta al pomodoro fresco",
  );
  await page.getByRole("button", { name: "Annulla", exact: true }).click();
  await expect(page.locator(".meal-card")).toContainText(
    "Frittata di zucchine",
  );
});

test("3 · cambiare porzioni nel rinvio mostra cosa resta senza un pasto", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pasti", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Porzioni", exact: true })
    .selectOption("1");
  const impact = page.getByRole("table", { name: "Prima e dopo" });
  await expect(impact).toContainText("Zucchine");
  await expect(impact).toContainText("Senza pasto");
});

test("3 · l'avviso di occasione occupata precede il prima/dopo e la Settimana apre sul pasto spostato", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pasti", exact: true }).click();
  const occasion = page.locator("#postpone select").first();
  const lunch = await occasion.evaluate(
    (select: HTMLSelectElement) =>
      [...select.options].find((o) => o.text.startsWith("Domani a pranzo"))!
        .value,
  );
  // Tomorrow's lunch is free in the seed: occupy it first from the week view.
  await page.getByRole("button", { name: /^Settimana/ }).click();
  await page.getByRole("button", { name: /^Domani,/ }).click();
  await page.getByRole("button", { name: "Aggiungi pranzo di domani" }).click();
  await page
    .getByRole("button", { name: "Metti in programma", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: /^Prossimo pasto/ }).click();
  await occasion.selectOption(lunch);
  const impact = page.locator(".card.impact");
  const order = await impact.evaluate((el) => {
    const w = el.querySelector(".occupied-warning")!;
    const t = el.querySelector(".impact-table")!;
    return !!(w.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
  await page.getByRole("button", { name: "Conferma lo spostamento" }).click();
  await page.getByRole("button", { name: /^Settimana/ }).click();
  await expect(page.getByRole("button", { name: /^Domani,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".week-meal")).toContainText(
    "Frittata di zucchine",
  );
});
