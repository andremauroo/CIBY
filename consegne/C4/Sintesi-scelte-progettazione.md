# CIBY · C4 — Sintesi delle scelte di progettazione

**MAGGICAL · Fondamenti di Human-Computer Interaction · Prototipo touch su smartphone**

CIBY aiuta chi gestisce in autonomia spesa e pasti a decidere cosa cucinare con ciò che ha e a riorganizzare il piano quando cambia la giornata. Riprendiamo il prototipo touch della C3 perché consente di confrontare a colpo d’occhio scorte, ricette e conseguenze di una scelta. La voce resta fuori da questa versione.

## Organizzazione e navigazione

| Sezione | Domanda a cui risponde | Contenuti e azioni |
| --- | --- | --- |
| **Oggi** | Che cosa richiede attenzione adesso? | Mostra i pasti di oggi e, solo se presenti, gli alimenti da usare prima. Le schede aprono il dettaglio pertinente, senza passare da una lista intermedia. |
| **Dispensa** | Che cosa ho e quanto ne ho? | Raccoglie gli alimenti, le quantità e le scadenze inserite. Il dettaglio permette di controllare e modificare i dati e la priorità. La prova libera inizia con la dispensa vuota. |
| **Pasti** | Che cosa ho in programma e quando? | Il calendario permette di cambiare giornata. Colazione, pranzo e cena mostrano il proprio stato e danno accesso a scelta, conferma o modifica. |

| **Fridgy** | Come potrei chiedere aiuto per decidere cosa cucinare? | Simula una chat con messaggi e allegati di esempio. Non fa parte dei tre task. |

La barra inferiore a pillola mantiene visibili Oggi, Dispensa, Pasti e Fridgy. Dalle schermate principali si accede anche a un profilo dimostrativo, con Account, Impostazioni e Preferenze non modificabili. Icona ed etichetta identificano ogni sezione; lo zafferano indica quella attiva. **Oggi** riassume e rimanda ai dettagli, mentre **Dispensa** e **Pasti** sono i luoghi in cui si gestiscono scorte e programma. Per esempio, aprendo un alimento da Oggi, la freccia torna a Oggi; aprendolo da Dispensa, torna alla lista.

## Decisioni nei tre task

| Task | Informazioni e controlli | Come si riconosce l’esito |
| --- | --- | --- |
| **T1 · Individuare cosa usare prima** | Le schede mostrano nome, quantità e scadenza, quando presente. Una scadenza entro sette giorni imposta la priorità nel prototipo; il controllo manuale permette di cambiarla. Con più alimenti, bordo della carta successiva e pallini rendono visibile che ce ne sono altri. | Si può indicare quale alimento usare prima e verificarne la priorità nel dettaglio. Se non ci sono priorità, Oggi non mostra la sezione. |
| **T2 · Scegliere una cena praticabile** | I filtri raccolgono tempo, persone e impegno; usare prima le scorte prioritarie è una preferenza facoltativa. Le schede di confronto riportano i vincoli non rispettati. Nel confronto il verde e l’etichetta indicano una priorità, non semplicemente la prima ricetta in elenco. | Il riepilogo permette di controllare la preparazione prima della conferma. Dopo il salvataggio, il pasto compare nel piano. |
| **T3 · Riorganizzare un pasto** | Nel dettaglio di un pasto in programma, spostare l’occasione è distinto dal cambiare preparazione. Il calendario aiuta a individuare una nuova occasione. Il percorso della C3 con l’invito è uno scenario dimostrativo, non una condizione per spostare un pasto. | Si controlla che la preparazione non sia più nella vecchia occasione, che compaia nella nuova e che gli altri pasti non vengano sovrascritti. Pianificare un uso non equivale a consumare le scorte. |

## Regole dell’interazione e scelte visive

- **Tornare e chiudere.** La freccia gialla torna di un passaggio. La X chiude il flusso senza essere un annullamento dei dati. Dopo un salvataggio, quando è presente, la spunta verde chiude la conferma mantenendo la modifica. Il controllo separato «Annulla operazione» ripristina lo stato precedente. Per la cena, il ritorno tiene conto dell’origine del flusso: Oggi o Pasti.
- **Riconoscere dove toccare.** Una scheda che apre un dettaglio è toccabile, senza un secondo pulsante per la stessa azione. Conferme e salvataggi hanno invece un pulsante esplicito, separato dal riepilogo.
- **Leggere su smartphone.** Progettiamo su un formato di riferimento da 390 px, con margini laterali regolari e controlli principali progettati intorno a 48 px. Fondo panna, verde e zafferano riprendono l’identità del sito. Titoli in Bricolage Grotesque e testi in Source Sans 3 distinguono gerarchia e informazioni operative. Etichette come «Da usare prima», «Da programmare» e «In programma» affiancano il colore.
- **Evitare errori.** La lista degli alimenti aggiungibili esclude quelli già presenti. Nel dettaglio di un pasto, un alimento assente e una quantità insufficiente sono condizioni distinte. La conferma rende visibile il nuovo stato prima di proseguire.

## Dal riscontro alla scelta

Il feedback C3 chiedeva di chiarire l’architettura complessiva: la barra e la ripartizione Oggi–Dispensa–Pasti danno un posto riconoscibile alle attività. Chiedeva anche di approfondire l’analisi dei task: per questo distinguiamo, per ciascuno, la decisione, le informazioni necessarie e il riscontro a schermo. Rispetto alla C2, separiamo i risultati della ricerca dalle ipotesi e dai dati dimostrativi: alimenti, quantità, date e ricette della prova non sono dati raccolti da utenti. Nel [diario C2](../C2/altro/P02-diario-originale.md) una persona ha rinviato una bowl dal venerdì al sabato: è un esempio concreto del bisogno di spostare un pasto senza perdere di vista gli ingredienti (T3), non una stima di quanto spesso accada.

[Riferimenti C3](../C3/README.md) · [Guida per la valutazione euristica](Guida-valutazione-euristica.md) · [Materiali C4](README.md)
