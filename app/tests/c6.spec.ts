import { test, expect } from "@playwright/test";

test("C6 · i cinque task in sequenza nella stessa sessione su viewport mobile", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Opzioni del prototipo" }).click();
  await page.getByRole("button", { name: "Avvia scenario C6" }).click();

  await expect(
    page.getByRole("heading", { name: "Cosa c’è di buono?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Sessione di prova" }),
  ).toContainText("Scenario C6");

  // Task 1: aggiungi un alimento con nome libero, quantità e posizione e ritrovalo in Dispensa
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await page
    .getByRole("button", { name: "Aggiungi alimento", exact: true })
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Pesto al basilico");
  await page.getByLabel("Quantità", { exact: true }).fill("1");
  await page
    .getByRole("combobox", { name: "Unità", exact: true })
    .selectOption("confezioni");
  await page
    .getByRole("combobox", { name: "Dove si trova", exact: true })
    .selectOption("Frigo");
  await page.getByRole("button", { name: "Salva alimento" }).click();
  const added = page.getByRole("button", {
    name: "Modifica Pesto al basilico",
  });
  await expect(added).toBeVisible();
  await expect(added).toContainText("1 confezioni");
  await expect(added).toContainText("In frigo");

  // Task 2: individua l'alimento prioritario e il motivo della priorità
  const firstFood = page.locator(".food-list .food-row").first();
  await expect(firstFood).toContainText("Zucchine");
  await expect(firstFood).toContainText("2 pezzi");
  await expect(firstFood).toContainText("Da usare per primi");
  await expect(firstFood).toContainText("Entro domani");

  await page.getByRole("button", { name: "Oggi", exact: true }).click();
  await expect(page.locator(".ingredient-hero")).toContainText(
    "2 pezzi di zucchine · entro domani",
  );

  // Task 3: scegli una cena semplice per una persona entro 20 minuti e ritrovala nel piano
  await page.getByRole("button", { name: "Ricette con Zucchine" }).click();
  await page.getByRole("button", { name: "Entro 20 min" }).click();
  await page
    .getByRole("button", {
      name: "Confronta le preparazioni CIBY con zucchine",
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Scegli per stasera" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "20 min", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Solo per me", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const frittata = page.locator(".compare-card", {
    hasText: "Frittata di zucchine",
  });
  await expect(frittata).toContainText("20 min");
  await expect(frittata).toContainText("Una padella");
  await frittata
    .getByRole("button", { name: "Metti in programma stasera" })
    .click();

  await expect(page.locator(".meal-card")).toContainText("Stasera");
  await expect(page.locator(".meal-card")).toContainText("1 persona");
  await expect(page.locator(".meal-card")).toContainText(
    "Frittata di zucchine",
  );

  // Task 4: sposta la cena a domani e verifica nel calendario che oggi sia di nuovo libera
  await page.getByRole("button", { name: "Cambia programma" }).click();
  const occasion = page.locator("#postpone select").first();
  const tomorrowDinner = await occasion.evaluate(
    (select: HTMLSelectElement) =>
      [...select.options].find((o) => o.text.startsWith("Domani a cena"))!
        .value,
  );
  await occasion.selectOption(tomorrowDinner);
  await page.getByRole("button", { name: "Conferma lo spostamento" }).click();

  await page.getByRole("button", { name: /^Settimana/ }).click();
  await expect(page.getByRole("button", { name: /^Domani,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".week-meal")).toContainText(
    "Frittata di zucchine",
  );

  await page.getByRole("button", { name: /^Oggi,/ }).click();
  await expect(
    page.getByRole("button", { name: "Aggiungi cena di oggi" }),
  ).toBeVisible();

  // Task 5: individua cosa manca per il pasto predisposto e ritrovalo nella lista della spesa
  const weekNeeds = page.locator(".week-needs");
  await expect(weekNeeds).toContainText("Pollo");
  await expect(weekNeeds).toContainText("mancano 150 g");
  await expect(weekNeeds).toContainText("Bowl di riso e pollo");
  await page
    .getByRole("button", { name: "Aggiungi i mancanti alla spesa (1)" })
    .click();
  await page.getByRole("button", { name: /Vai alla spesa/ }).click();

  await expect(
    page.getByRole("heading", { name: "La prossima spesa." }),
  ).toBeVisible();
  await expect(page.locator(".shopping-item")).toContainText("Pollo");
  await expect(page.locator(".shopping-item")).toContainText("150 g");
});

test("C6 · riavvio ripristina stato, filtri e chat; uscita conserva dati e chiave AI personali", async ({
  page,
}) => {
  await page.goto("/");
  // Imposta dati personali, chat personale e chiave AI personale nel browser
  await page.evaluate(() => {
    localStorage.setItem(
      "ciby-fridgy",
      JSON.stringify({
        provider: "groq",
        key: "gsk_personal_secret_key",
        model: "llama-3.3-70b-versatile",
      }),
    );
  });
  await page.reload();
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await page.getByRole("button", { name: "Usa 1 pezzo di Zucchine" }).click();
  await expect(
    page.getByRole("button", { name: "Modifica Zucchine" }),
  ).toContainText("1 pezzi");
  const personal = await page.evaluate(() => ({
    state: localStorage.getItem("ciby-v1"),
    chat: localStorage.getItem("ciby-fridgy-chat"),
    key: localStorage.getItem("ciby-fridgy"),
  }));

  // Avvia C6 da M
  await page.getByRole("button", { name: "Opzioni del prototipo" }).click();
  await page.getByRole("button", { name: "Avvia scenario C6" }).click();

  // Verifica Fridgy in modalità dimostrativa senza leggere la chiave personale
  await page.getByRole("button", { name: "Fridgy", exact: true }).click();
  await expect(page.locator(".fridgy-mode")).toContainText(
    "Demo conversazionale, senza AI generativa",
  );
  await expect(
    page.getByRole("button", { name: "Impostazioni AI" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Attiva l’AI gratuita" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Solo per me" }).click();
  await expect(page.locator(".message.user")).toContainText("Solo per me");

  // Modifica dispensa, filtri e spesa durante la prova
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await page.getByLabel("Cerca un alimento").fill("zucch");
  await page.getByRole("button", { name: "Frigo", exact: true }).click();
  await page.getByRole("button", { name: "Usa 1 pezzo di Zucchine" }).click();
  await expect(
    page.getByRole("button", { name: "Modifica Zucchine" }),
  ).toContainText("1 pezzi");

  await page.getByRole("button", { name: "Pasti", exact: true }).click();
  await page.getByRole("button", { name: /^Settimana/ }).click();
  await page
    .getByRole("button", { name: "Aggiungi i mancanti alla spesa (1)" })
    .click();

  // I dati personali in localStorage non sono stati toccati
  expect(
    await page.evaluate(() => ({
      state: localStorage.getItem("ciby-v1"),
      chat: localStorage.getItem("ciby-fridgy-chat"),
      key: localStorage.getItem("ciby-fridgy"),
    })),
  ).toEqual(personal);

  // Ricomincia la prova: torna a Oggi e ripristina dispensa, calendario, spesa, filtri e chat
  await page.getByRole("button", { name: "Ricomincia la prova" }).click();
  await expect(
    page.getByRole("heading", { name: "Cosa c’è di buono?" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await expect(page.getByLabel("Cerca un alimento")).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Tutto", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Modifica Zucchine" }),
  ).toContainText("2 pezzi");
  await page.getByRole("button", { name: /^Spesa/ }).click();
  await expect(page.locator(".shopping-item")).toHaveCount(0);

  await page.getByRole("button", { name: "Fridgy", exact: true }).click();
  await expect(page.locator(".message.user")).toHaveCount(0);

  // Esci dalla prova: riapre i dati personali e la chiave AI
  await page.getByRole("button", { name: "Esci dalla prova" }).click();
  await expect(
    page.getByRole("region", { name: "Sessione di prova" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Modifica Zucchine" }),
  ).toContainText("1 pezzi");
  await page.getByRole("button", { name: "Fridgy", exact: true }).click();
  await expect(page.locator(".fridgy-mode")).toContainText("AI attiva");
});

test("C6 · controlli accessibili su smartphone anche con viewport ridotto da tastiera virtuale", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await page.goto("/");
  await page.getByRole("button", { name: "Opzioni del prototipo" }).click();
  await page.getByRole("button", { name: "Avvia scenario C6" }).click();

  await page.getByRole("button", { name: "Dispensa", exact: true }).click();
  await page
    .getByRole("button", { name: "Aggiungi alimento", exact: true })
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Hummus");
  const saveButton = page.getByRole("button", { name: "Salva alimento" });
  await saveButton.scrollIntoViewIfNeeded();
  await expect(saveButton).toBeVisible();
  await saveButton.click();
  await expect(
    page.getByRole("button", { name: "Modifica Hummus" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Fridgy", exact: true }).click();
  const composerInput = page.getByLabel("Messaggio per Fridgy");
  const fontSize = await composerInput.evaluate((el) =>
    parseFloat(getComputedStyle(el).fontSize),
  );
  expect(fontSize).toBeGreaterThanOrEqual(16);
  await composerInput.fill("Solo per me, 20 minuti");
  const sendButton = page.getByRole("button", { name: "Invia messaggio" });
  await expect(sendButton).toBeVisible();
  await sendButton.click();
  await expect(page.locator(".ideas")).toContainText("Frittata di zucchine");
});
