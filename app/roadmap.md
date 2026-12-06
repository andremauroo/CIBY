# CIBY — Roadmap dell'applicazione

Conserviamo qui le possibilità di evoluzione di CIBY, a partire dai bisogni emersi nella [C2](../consegne/C2/README.md) e dai tre task della [C3](../consegne/C3/README.md). Le idee future non sono funzionalità già validate né impegni di sviluppo.

## Stato di partenza

Il [prototipo attuale](README.md) comprende dispensa, ricettario, Fridgy in modalità dimostrativa o con AI configurata, calendario dei pasti, lista della spesa e conferme di consumo. La modalità touch è la soluzione principale; la voce è una direzione secondaria esplorata nei prototipi C3, ma non implementata come riconoscimento vocale.

## Idee e sviluppi

| Area | Stato | Prossima verifica |
| --- | --- | --- |
| Aggiornamento vocale della dispensa | Prototipo vocale simulato C3 | Dettatura di più alimenti, quantità e date, chiarimenti e conferma |
| Assistenza vocale durante la preparazione | Da esplorare | Continuità con l'app touch e supporto a mani impegnate; possibili integrazioni con dispositivi domestici come Alexa e HomePod |
| Smartwatch | Da esplorare | Richieste brevi, riepilogo comprensibile e passaggio allo smartphone per i dettagli |
| Acquisto di ingredienti mancanti | Lista della spesa già disponibile; acquisto esterno da esplorare | Confronto tra preparazioni già fattibili e servizi esterni, quantità e tempi compatibili con il pasto |
| Health tracking | Riepilogo locale dei consumi ed esiti già disponibile; integrazione esterna da esplorare | Fonti dei valori, porzioni e condivisione dei soli pasti effettivamente consumati e confermati |
| Mascotte personalizzabile | Da esplorare | Verificare se la personalizzazione rende il supporto più comprensibile |
| Preferenze alimentari | Parzialmente disponibile: filtro senza carne e pesce e richieste a Fridgy | Comprensione delle preferenze, gestione delle eccezioni e verifica della compatibilità delle proposte |
| Informazioni sugli allergeni | Da approfondire con ricerca dedicata | Fonti affidabili, aggiornamento delle informazioni e gestione dell'incertezza; nessuna garanzia di idoneità è attualmente prevista |
| Supporto per persone con diabete | Ipotesi separata dal perimetro attuale | Ricerca con utenti e professionisti prima di definire requisiti o funzionalità |
| Uniformazione visiva | Da realizzare | Adottare la [linea grafica del sito v2](../design/identita-visiva.md), prevedendo anche una palette notturna coerente |

Le idee su acquisti esterni e health tracking sono **estensioni**, distinte dai flussi attuali: pianificare un pasto non significa consumarlo, e l'app non effettua acquisti esterni. Gli sviluppi relativi alla salute richiedono una valutazione specifica prima di entrare nel prodotto.

## Prossima iterazione sui task C3

| Priorità | Sviluppo | Come verificarlo |
| --- | --- | --- |
| T3 · Cambio di programma | Il rinvio in Settimana mostra le occasioni occupate e chiede conferma. Il prossimo passo è mostrare come cambiano mancanze e quantità libere quando si cambia anche ricetta o porzioni. | Provare a rinviare un pasto quando il pranzo di domani è occupato, poi confrontare adattamento e rinvio partendo dalle stesse scorte. |
| T1/T2 · Dalla dispensa alla cena | Conservare il vincolo di tempo e la scorta scelta quando si passa da Oggi al confronto delle ricette. | Partire da un alimento prioritario, trovare una cena entro 15 minuti e ritrovare la scelta nel calendario. |
| Navigazione touch | Esplicitare le quattro sezioni nel prototipo e collegare settimana e lista della spesa nei punti in cui emergono le mancanze. | Osservare persone che partono da Oggi, senza istruzioni sui pulsanti da usare, su telefoni reali. |

### Stato dell'implementazione (30 novembre 2026)

| Priorità | Nella webapp | Verifica automatica |
| --- | --- | --- |
| 1 · Orientamento | Struttura Oggi, Dispensa, Pasti, Fridgy. In Pasti i pulsanti **Ricettario** e **Spesa** sono sempre visibili; il riepilogo della Settimana ha **Vai alla spesa**. Restano il giorno scelto in Settimana, la ricerca e il filtro del ricettario e il limite di tempo. | `tests/c3.spec.ts`, test 1 |
| 2 · T1 → T2 | Dal ricettario filtrato su un alimento, **Confronta preparazioni con…** apre il confronto con l'ingrediente e il tempo sempre visibili in cima. Ogni scheda (confronto, ricettario, settimana) mostra nello stesso punto tempo, impegno, “Usa…”, mancanze e dosi da confermare. Senza risultati, un pulsante per ogni vincolo da allentare. | `tests/c3.spec.ts`, test 2 |
| 3 · T3 | Cambiare ricetta del prossimo pasto, o porzioni e occasione nel rinvio, mostra una tabella **prima → dopo** per ingredienti assegnati, quantità senza un pasto e da comprare. Si conferma esplicitamente e resta «Annulla». | `tests/c3.spec.ts`, test 3 |
| 4 · Accessibilità | Ogni stato ha testo o icona oltre al colore: ✓ selezionato e disponibile, ! mancante, ? da confermare (bordo tratteggiato), ∅ nessun risultato, “non possibile ora”, occasioni occupate nominate nel menù. Controllati tema chiaro e notte a 375 px. | Revisione visiva |

### Figma allineato alla webapp

Il prototipo allineato è nel file [CIBY · C4 Webapp allineata](https://www.figma.com/design/tatwTAMM04qqzYsoCThYlU), pagina **C4 · Webapp allineata**. È provvisorio: il file C3 del gruppo è in sola lettura per l'account che l'ha preparato. Variabili (`CIBY C3 / Wireframe`) e stili di testo (`CIBY C3/…`) hanno gli stessi nomi del file C3, così il contenuto si può spostare lì appena c'è il permesso di modifica.

- **Componenti con Auto layout e varianti:** Barra di navigazione (una variante per sezione), Voce di navigazione, Riga alimento, Fatto ricetta (`RecipeFacts`), Riga ingrediente (`MealNeedsList`), Scheda ricetta, Riga impatto e Riepilogo cambio (`ImpactSummary`), Pulsante, Opzione segmentata, Messaggio con Annulla, Scheda pasto, Intestazione app, Alimento da usare presto. Gli stati selezionato, mancante, da confermare, occupato e nessun risultato hanno sempre un'etichetta o un'icona oltre al bordo. Le icone della barra sono gli SVG della webapp.
- **Percorsi da Oggi (S01–S10)**, con le etichette della webapp e un unico scenario: mozzarella entro domani (T1), cena entro 15 minuti per una persona con prima → dopo (T2), rinvio su un pranzo occupato con avviso, conferma e Annulla (T3), poi Settimana e Vai alla spesa. Tre flussi di prototipo: T1 + T2, T3, Orientamento.

**Confronto sullo stesso scenario (30 novembre 2026).** Ogni passo è stato ripetuto nella webapp e nel prototipo: stessi testi, stessi numeri del prima → dopo, stesso percorso di ritorno (× chiude il ricettario o il confronto e torna a Oggi; Annulla ripristina il passo precedente; dalla Spesa, Pasti riapre la Settimana sul giorno scelto). Il confronto ha portato a due correzioni nella webapp, verificate da `tests/c3.spec.ts`: l'avviso di occasione occupata ora precede la tabella prima → dopo, e la Settimana si apre sul giorno del prossimo pasto invece che su Oggi. Nel prototipo sono stati aggiunti “Cerca nel ricettario italiano” nello stato senza risultati e la riga “Usa per primi” nelle schede. La tabella completa è nel file Figma, nella tavola “Confronto con la webapp”.

## Criteri di evoluzione

Per ripetere una prova nelle stesse condizioni, aprire **Opzioni del prototipo → Avvia la prova**. La sessione parte da Oggi con mozzarella da usare entro domani, una cena in programma e il pranzo di domani già occupato. Il comando **Ricomincia la prova** ripristina questo scenario. Le modifiche e la conversazione dimostrativa della sessione restano in memoria fino all’uscita, con i dati personali conservati nel browser.

Prima di ampliare l'app, valutiamo le interazioni legate ai bisogni principali: riconoscere le priorità di utilizzo, scegliere una preparazione praticabile, adattare il piano e valutare gli acquisti. Per ogni nuova idea documentiamo la situazione d'uso, il bisogno, la soluzione ipotizzata e la prima verifica utile.

[Torna all'applicazione](README.md) · [Torna al progetto CIBY](../README.md)
