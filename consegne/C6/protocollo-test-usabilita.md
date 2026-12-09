# Protocollo di test di usabilità — CIBY (C6)

Documento operativo per condurre il primo ciclo di test di usabilità su smartphone con la webapp CIBY in **modalità di prova · Scenario C6**.

---

## 1. Obiettivo, partecipanti e ruoli

- **Obiettivo:** osservare persone rappresentative del target mentre completano cinque attività realistiche in sequenza su smartphone, per individuare problemi di comprensione, navigazione e flusso prima del rilascio finale.
- **Pilota (1 sessione):** prova completa su **telefono fisico** con una persona esterna al flusso di sviluppo (amico o collega) per verificare tempi, chiarezza delle consegne, rete locale e assenza di bug evidenti prima di coinvolgere il campione.
- **Partecipanti (circa 5):** giovani adulti (18–30 anni) che gestiscono in autonomia la propria spesa e i propri pasti, non coinvolti nel progetto CIBY. Cinque partecipanti per iterazione consentono di far emergere i principali problemi di usabilità e di correggerli prima di un secondo ciclo, limitando l’effetto mascheramento.
- **Modalità:** sessioni **individuali** (un partecipante alla volta, durata stimata 20–25 minuti) con **think-aloud** (pensare ad alta voce durante lo svolgimento).
- **Ruoli:**
  - **1 facilitatore esterno** a chi ha progettato o sviluppato l’app: accoglie il partecipante, legge le consegne, mantiene il ritmo e resta neutrale.
  - **1–2 osservatori:** annotano tempi, percorsi, errori, esitazioni, commenti verbali ed esiti senza interagire con il partecipante.

### Regole di conduzione del facilitatore

- **Sì:** *«A che cosa stai pensando?»*, *«Continua pure a parlare ad alta voce»*, *«Non scoraggiarti, prova come faresti di solito»*.
- **No:** *«A che cosa serve quel pulsante?»*, *«Perché hai toccato lì?»*, indicare schede o etichette dell’interfaccia (evitare interferenza cognitiva).
- **Quando intervenire:** solo in caso di blocco prolungato (es. oltre 60–90 s senza progressi o richiesta esplicita di abbandono), fornendo un aiuto minimo e registrandolo subito nella scheda.

---

## 2. Briefing, consenso informato e profilo

Prima di consegnare il telefono:

1. **Mettere a proprio agio:** *«Stiamo provando l’applicazione, non te. Non ci sono risposte giuste o sbagliate: eventuali difficoltà o errori dipendono dal prototipo e ci aiutano a migliorarlo.»*
2. **Privacy e consenso informato (scritto):** spiegare quali dati vengono raccolti (appunti scritti, tempi, esiti, eventuale registrazione audio del think-aloud), finalità didattiche del corso, anonimizzazione (codici `P1`–`P5`) e diritto di interrompere in qualsiasi momento. Raccogliere firma/consenso prima di iniziare.
3. **Breve scheda anagrafica:** età, frequenza d’uso di smartphone/webapp, abitudini su spesa e cucina, eventuale uso di app simili e conoscenza pregressa di CIBY.
4. **Spiegare il think-aloud:** invitare a descrivere a voce alta cosa si cerca, cosa ci si aspetta e cosa sorprende.

---

## 3. Preparazione tecnica su telefono nella rete locale

> **Nota metodologica:** i test Playwright del repository verificano i flussi su viewport mobile emulato in Chromium; non sostituiscono il **pilota e le sessioni su telefono fisico** (touch reale, Safari/Chrome mobile, tastiera virtuale fisica e leggibilità su schermo reale).

### Aprire la webapp sul telefono (stessa Wi-Fi)

1. Collegare computer e smartphone alla stessa rete Wi-Fi (evitando reti guest con isolamento client o VPN attive).
2. Sul computer, avviare il server di sviluppo dalla cartella `app/`:
   ```sh
   cd app
   npm run dev
   ```
   *(Su Windows PowerShell: `npm.cmd run dev`.)*
3. Leggere nel terminale l’indirizzo **Network** mostrato da Vite (es. `http://192.168.1.20:5173`) e aprirlo in Safari (iPhone) o Chrome (Android). Non usare `localhost` sul telefono.
4. *Alternativa Android via cavo USB (se la Wi-Fi isola i dispositivi):* lasciare attivo `npm run dev`, eseguire `npm run phone:usb` in un secondo terminale e aprire `http://localhost:5173` su Chrome Android.

### Avviare e azzerare lo Scenario C6

1. Toccare **M** (`Opzioni del prototipo`, in alto a destra) → sezione **Prova di usabilità** → **Avvia scenario C6**.
2. Verificare che l’app sia su **Oggi** con la barra **Sessione di prova · Scenario C6**:
   - **Dispensa iniziale:** Zucchine (`2 pezzi`, Frigo, *Da usare per primi* + *Entro domani*), Uova (`4 pezzi`, Frigo), Riso (`250 g`, Dispensa), Pomodori (`4 pezzi`, Frigo), Pasta (`500 g`, Dispensa), Carote (`2 pezzi`, Frigo). Tutte le unità sono coerenti con il ricettario locale (zucchine in **pezzi**, non in grammi).
   - **Calendario iniziale:** cena di oggi e cena di domani libere; **Bowl di riso e pollo** (1 persona) già prevista per **dopodomani a pranzo** (mancano `150 g` di pollo).
   - **Lista della spesa:** vuota.
   - **Fridgy:** modalità dimostrativa isolata (non legge la chiave AI personale e non salva chat o dati nel browser).
3. **Tra un partecipante e il successivo:** toccare **Ricomincia la prova** (nella barra in alto o dentro **M**). Riporta a **Oggi** e ripristina dispensa, calendario, lista della spesa, filtri e chat della prova.
4. **A fine giornata:** toccare **Esci dalla prova** per tornare ai dati personali del browser.

---

## 4. Consegne per i partecipanti (da leggere / consegnare)

I cinque task si svolgono **in sequenza nella stessa sessione**, senza riavviare la prova tra un task e il successivo. Consegnare un foglietto alla volta o leggere testualmente senza nominare pulsanti o sezioni.

1. **Task 1 — Nuovo acquisto in casa**
   *«Hai appena comprato una confezione di pesto al basilico e l’hai riposta in frigo. Registrala in CIBY indicando quantità e posizione, poi verifica che compaia tra le tue scorte.»*
2. **Task 2 — Cosa usare per primo**
   *«Prima di decidere cosa cucinare, vuoi evitare sprechi. Guardando quello che hai in casa, dimmi quale alimento conviene usare per primo e perché.»*
3. **Task 3 — Scegliere la cena di stasera**
   *«Stasera ceni da solo e hai al massimo 20 minuti. Scegli una preparazione semplice che puoi fare con ciò che hai già in casa, cercando di usare l’alimento prioritario, e inseriscila nel piano per stasera. Poi controlla che risulti programmata.»*
4. **Task 4 — Cambio di programma**
   *«Un amico ti invita a cena fuori all’ultimo minuto. Sposta la cena che hai appena programmato a domani sera e verifica nel calendario che la cena di oggi sia tornata libera.»*
5. **Task 5 — Ingrediente mancante per un altro pasto**
   *«Nel tuo piano c’è già un altro pasto previsto per i prossimi giorni. Scopri quale ingrediente ti manca per prepararlo, aggiungilo alla lista della spesa e verifica che compaia lì.»*

---

## 5. Criteri di successo per gli osservatori

| Task | Stato di partenza | Esito atteso | Completamento autonomo | Completamento con aiuto | Mancato completamento |
| --- | --- | --- | --- | --- | --- |
| **T1** | Oggi, Scenario C6 appena avviato | `Pesto al basilico` presente in Dispensa con quantità `1 confezioni` e posizione `Frigo` | Inserisce nome libero, quantità/unità, posizione e ritrova la voce senza interventi | Completa dopo un indizio minimo (es. su come aprire il modulo o salvare) | Non salva l’alimento, salva dati errati senza accorgersene o abbandona |
| **T2** | Fine T1 (Dispensa con Pesto aggiunto) | Riconosce **Zucchine** (`2 pezzi`) come prioritarie e indica il motivo (*Da usare per primi* / *Entro domani*) | Identifica Zucchine e motiva correttamente da Oggi o Dispensa | Arriva alla risposta solo dopo sollecitazione mirata | Indica un alimento diverso o non riesce a spiegare la priorità |
| **T3** | Fine T2 (cene di oggi e domani libere; Bowl a dopodomani) | Una preparazione compatibile per **1 persona** entro **20 min** (tipicamente *Frittata di zucchine*) è programmata per **Stasera**; *Bowl di riso e pollo* resta nel piano | Trova e programma la cena per stasera (via confronto, ricettario, settimana o Fridgy) e la verifica nel piano | Completa dopo un aiuto su vincoli, porzioni o conferma | Sceglie una ricetta non compatibile/oltre 20 min, sovrascrive la Bowl o non programma stasera |
| **T4** | Fine T3 (cena di stasera programmata) | La cena scelta è su **Domani a cena** e nel calendario **Oggi · Cena** risulta libera | Sposta il pasto a domani sera e verifica in calendario che oggi a cena sia libera | Completa lo spostamento o la verifica solo dopo un aiuto | Non sposta il pasto, lo sposta nel giorno/slot errato o non verifica la liberazione di oggi |
| **T5** | Fine T4 (*Bowl di riso e pollo* a dopodomani a pranzo, `Pollo` assente) | Riconosce che manca **Pollo (`150 g`)** per *Bowl di riso e pollo*, lo aggiunge alla spesa e lo ritrova nella lista della spesa | Individua il mancante, lo aggiunge alla spesa e lo verifica nella lista senza aiuti | Completa dopo un aiuto su dove vedere i mancanti o la lista spesa | Non individua il pollo mancante o non riesce ad aggiungerlo/ritrovarlo in spesa |

---

## 6. Scheda di raccolta dati (per partecipante)

Compilare una scheda per ciascun partecipante (`P0` pilota, `P1`–`P5` test).

**Partecipante:** `____` · **Data:** `____` · **Telefono / Browser:** `____` · **Facilitatore:** `____` · **Osservatori:** `____`

| Task | Esito (`Autonomo` / `Con aiuto` / `Mancato`) | Tempo (s) | Errori non critici (recuperati) | Errori critici (bloccanti) | Aiuti ricevuti (n. e tipo) | Facilità percepita SEQ (1–7) | Note e citazioni think-aloud |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **T1** | | | | | | | |
| **T2** | | | | | | | |
| **T3** | | | | | | | |
| **T4** | | | | | | | |
| **T5** | | | | | | | |

### Domanda post-task (SEQ, subito dopo ogni task)

> *«Nel complesso, quanto è stato facile completare questa attività?»*
> **1** = Molto difficile · **2** · **3** · **4** · **5** · **6** · **7** = Molto facile

### Breve debriefing finale (3–5 minuti)

1. Quale passaggio ti è sembrato più immediato e quale più confuso?
2. C’è stato un momento in cui ti aspettavi un risultato diverso dopo un tocco?
3. Useresti CIBY nella tua routine settimanale? Cosa cambieresti per prima cosa?

---

## 7. Analisi dei risultati, priorità e verifica delle correzioni

1. **Raggruppamento per task:** al termine delle 5 sessioni, unire gli appunti di tutti gli osservatori in una vista per singolo task (`T1`–`T5`), riportando:
   - tassi di completamento (`Autonomo`, `Con aiuto`, `Mancato`);
   - tempo mediano e intervallo;
   - numero e ricorrenza degli errori (critici e non critici);
   - punteggio SEQ mediano (1–7);
   - pattern qualitativi ricorrenti dal think-aloud (es. etichette fraintese, percorsi inattesi, controlli poco visibili con tastiera aperta).
2. **Assegnazione priorità ai problemi:** classificare ogni problema emerso (anche da un solo partecipante se grave) secondo quattro livelli:
   - **Bloccante (P0):** impedisce il completamento del task o causa perdita/sovrascrittura di dati → correzione obbligatoria prima del passo successivo.
   - **Rilevante (P1):** provoca errori ripetuti, forte rallentamento o richiede aiuto del facilitatore → alta priorità.
   - **Secondario (P2):** esitazione o deviazione minore superata in autonomia → bassa priorità.
   - **Irrilevante (P3):** dettaglio cosmetico o preferenza soggettiva isolata → rimandabile.
3. **Collegamento correzione → verifica successiva:** nessuna modifica si considera chiusa senza verifica. Registrare ogni intervento nella tabella seguente:

| ID | Task | Problema osservato (frequenza) | Priorità | Correzione applicata | Verifica successiva (automatica + su telefono) | Stato |
| --- | --- | --- | --- | --- | --- | --- |
| `U-01` | | | `P0`/`P1`/`P2`/`P3` | | Test Playwright + controllo su telefono nel ciclo successivo | Aperta / Verificata |
