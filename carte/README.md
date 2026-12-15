# Form a carte per i clienti

Ogni cliente ha il suo form: `carte/<nome>.html`. Lo stile (`carte.css`) e il motore (`motore.js`) sono uno solo per tutti.
Le risposte di un cliente non si mescolano con quelle di un altro: il server del CRM le attacca al lead del token e scrive nel messaggio il nome del form.

## Fare il form di un cliente nuovo

1. Copia `urugames.html` in `<nome>.html` (minuscole, cifre e trattini).
2. Sul `<form id="f">` cambia `data-modulo="<nome>"`. Se non servono livelli d'analisi, togli `data-analisi`.
3. Riscrivi le carte dentro `#tavolo` e, per ognuna, il suo `<li data-k>` in `#giocate` (stesso `data-k`). L'ultima carta è sempre l'invio.
   - Ogni carta domanda ha una riga `.pc-desc` (o `.pc-rule`): senza, "Gioca la carta" va in errore. Un campo libero è una `<textarea>`.
   - Carta domanda: le scelte in `.opt-row` (`data-label` = nome del gruppo nella risposta). Senza scelte si scarta; `data-vuota` cambia il testo del pulsante.
   - Carta modulo: `data-modulo data-min data-max` (euro, IVA esclusa) e uno `<span class="prezzo">` nel tipo; `data-base` se non si può scartare.
   - `data-campo` è il nome della risposta nel CRM e nella mail: al massimo 20 per form, fino a 60 caratteri.
4. Se il form non ha prezzi, togli `#forbice` dall'introduzione e `#riepilogo`/`#analisi` dalla carta finale.
5. Con il token il campo nome è nascosto, perché sappiamo già chi è. Se del lead conosciamo solo il negozio e non la persona che risponde, metti `data-chiedi-nome` sul `<form id="f">`: il campo resta visibile e facoltativo.

Il server non va toccato: accetta qualunque nome di form (vedi `docs/server.md` del repository ggdb-crm).

## Link e prove

- Link al cliente: `https://ggdb-tcg.github.io/landingPage/carte/<nome>.html?t=<token>`, con il token della colonna U "Token form" del CRM.
- Per provare un form si usa il token del contatto PROVA-01 ("Davide (prova del form)"): le risposte finiscono sulla sua riga, mai su un cliente.
- In locale: `python3 -m http.server 8777 --bind 127.0.0.1` dalla radice del sito, poi `http://127.0.0.1:8777/carte/<nome>.html`. Da lì il CRM non risponde (accetta solo https://ggdb-tcg.github.io): compare il ripiego WhatsApp, è normale.
- `domande.html` (form prima della call) resta alla radice per i link già mandati.
