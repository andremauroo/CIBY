# CIBY · C4 — Guida per la valutazione euristica

**MAGGICAL · Prototipo touch su smartphone · Materiale per il Compito 5**

## Scopo, persone e contesto

CIBY aiuta a decidere cosa preparare con gli alimenti già disponibili, dare precedenza a quelli da usare prima e cambiare il piano senza perdere di vista gli ingredienti. Si rivolge soprattutto a giovani adulti (18–30 anni) che gestiscono in autonomia, o con coinquilini, spesa e pasti. Si usa sullo smartphone, ad esempio in cucina, al momento di decidere la cena o quando un imprevisto cambia la giornata.

## Prima della prova

Apri il [prototipo touch C4](https://www.figma.com/proto/qMvWetgug1PO1HhP2BMInW?page-id=0%3A1&node-id=3-33&starting-point-node-id=3%3A33&scaling=scale-down), preferibilmente su smartphone in verticale. La prova parte da **Oggi**, con la dispensa vuota. Il calendario è dimostrativo: «oggi» è **30 novembre 2026** e «domani» è **1 dicembre 2026**, indipendentemente dal giorno in cui fai la prova. Esegui T1, T2 e T3 nella stessa sessione: le scorte inserite nel primo scenario servono al secondo; il pasto scelto nel secondo serve al terzo. Se vuoi ripetere l’intera prova, riavvia l’anteprima di Figma. Il riavvio azzera i dati dimostrativi.

## Scenari da provare

| Task | Situazione e obiettivo | Quando hai concluso |
| --- | --- | --- |
| **T1 · Individuare cosa usare prima** | Hai in casa **400 g di zucchine**, **4 uova** e **200 g di riso**. Registra le scorte: le zucchine hanno una scadenza nei prossimi giorni, le altre due non sono urgenti. Poi scopri quale alimento useresti per primo e perché. | Sai dire quale alimento ha priorità e riconosci quantità e scadenza nel suo dettaglio. |
| **T2 · Scegliere una cena praticabile** | Stasera cucini per **una persona**, hai **20 minuti** e vuoi fare pochi passaggi. Ti piacerebbe usare un alimento prioritario, se c’è una proposta compatibile. Confronta le idee e metti in programma una cena praticabile con le scorte registrate. | Il pasto è in programma per stasera. Sai spiegare perché la ricetta scelta rispetta i vincoli e perché hai scartato almeno un’alternativa. |
| **T3 · Riorganizzare un pasto** | Dopo aver programmato la cena, scopri che stasera mangerai fuori. Domani sera sei a casa. Riorganizza la preparazione prevista, mantenendo un’occasione per usare gli ingredienti, senza sovrascrivere altri pasti. | La preparazione compare nella nuova occasione e non più nella cena di oggi. Riapri il dettaglio e verifica quali informazioni sulla preparazione restano disponibili. |

Non serve seguire una sequenza di pulsanti prescritta. Dopo il primo giro, prova a tornare indietro durante il confronto delle idee o a chiudere un cambio di programma **prima** di confermarlo. Verifica che il programma già salvato resti quello di partenza. Per T3, se devi ripartire, programma di nuovo la cena di T2 prima di provare il rinvio.

## Limiti della simulazione

- Alimenti, quantità, date, ricette e porzioni provengono da un insieme di esempi. Non ci sono un inventario reale, suggerimenti generati da un motore di ricette, dati persistenti tra sessioni o una previsione sulla sicurezza degli alimenti.
- Non ci sono un account reale, notifiche di sistema, cucina effettiva o interazione vocale. Il profilo mostra le sezioni Account, Impostazioni e Preferenze, ma non permette di modificare i dati. Fridgy simula una chat con risposte e allegati di esempio: non consente testo libero, caricamenti reali o risposte generate da IA. I messaggi di conferma interni al prototipo sono simulati. Confermare una ricetta cambia il **programma**, non registra il consumo.
- L’inserimento da catalogo fa parte della prova Figma; la [pagina per le prove di usabilità](prototipi/CIBY-Test.html) offre anche un esempio **separato** di digitazione libera. Non trasferisce gli alimenti inseriti al prototipo Figma.

## Come annotare un problema

Indica **task e schermata**, cosa hai fatto, cosa ti aspettavi e cosa è successo. Aggiungi l’euristica pertinente e l’impatto: semplice esitazione, recupero necessario o task bloccato. Distingui un limite simulato da un’interazione che non risponde come dovrebbe. Se un gesto non funziona, indica dispositivo e browser e se il problema si ripete; i pallini sotto le schede di Oggi permettono di provare il passaggio anche senza scorrere.

[Riferimenti C3](../C3/README.md) · [Materiali C4](README.md)
