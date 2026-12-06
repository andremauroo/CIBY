# C4 — Scelte progettuali

CIBY aiuta chi gestisce i pasti in casa a usare le scorte disponibili e a cambiare programma quando tempo, ingredienti o impegni cambiano. In C3 abbiamo esplorato gli stessi bisogni con un prototipo touch e con un dialogo vocale simulato. Abbiamo scelto il touch come interazione principale perché permette di confrontare le opzioni e rileggere gli effetti di una scelta prima di confermarla. [Presentazione C3](../C3/presentazione/CIBY-C3.pdf)

## Architettura e navigazione

| Area | Contenuti e azioni |
|---|---|
| **Oggi** | Alimenti da usare presto, prossimo pasto e accessi al ricettario, al confronto e alla settimana. È il punto di partenza dei task. |
| **Dispensa** | Alimenti, quantità, posizione e priorità. La webapp permette di aggiungerli e modificarli e ospita anche la lista della spesa. |
| **Pasti** | Prossimo pasto, settimana e ricettario. Da qui si può confrontare una preparazione con il piano attuale, cambiarla o rinviarla. |
| **Fridgy** | L’assistente riprende il contesto di scorte e pasti e propone alternative che la persona può valutare. |

La barra in basso mantiene riconoscibili le quattro aree con icona e testo e indica quella attiva. Le scorciatoie contestuali evitano di ripetere una ricerca. Dall’alimento in Oggi si apre il ricettario già filtrato e, nel passaggio al confronto, resta visibile l’ingrediente scelto. Ricettario e confronto si possono chiudere per tornare alla schermata di partenza. In Pasti, la settimana rende visibili le occasioni occupate e collega le mancanze alla spesa.

## Decisioni nei tre task

| Task | Decisione e informazioni necessarie | Riscontro dell’interfaccia |
|---|---|---|
| **T1 · Alimenti prioritari** | Decidere quale alimento usare per primo leggendo data, priorità e quantità. | Le etichette riportano la vicinanza della data. L’alimento selezionato diventa un filtro visibile nelle ricette. |
| **T2 · Cena praticabile** | Scegliere una ricetta entro il tempo disponibile, confrontando impegno, porzioni e ingredienti disponibili o mancanti. | Le schede ripetono gli stessi dati nello stesso ordine. Il riepilogo mostra l’effetto sul piano prima della conferma. Se i filtri escludono tutte le opzioni, la persona può allentare un vincolo alla volta. |
| **T3 · Cambio di programma** | Scegliere una nuova occasione o cambiare ricetta e capire quali ingredienti rimarranno liberi o andranno acquistati. | L’occasione già occupata è segnalata prima della conferma. Il riepilogo prima/dopo mostra gli effetti. Dopo la conferma, «Annulla» permette di recuperare il piano precedente. |

La **priorità** è scelta dalla persona, mentre **da usare presto** segnala una data vicina. Gli ingredienti **assegnati** sono previsti per un pasto. Le scorte si aggiornano quando si conferma ciò che si è cucinato. Queste distinzioni collegano il prototipo ai bisogni emersi nella C2 e rendono osservabili le decisioni richieste nei tre task. [Bisogni e scenari C2](../C2/README.md)
