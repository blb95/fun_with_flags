# Intermediario di Globy

Globy chiede le risposte a **Qwen3.8 27B** su [Groq](https://groq.com) (con GPT-OSS 120B di riserva). La chiave di Groq non può stare nel sito, perché chiunque la leggerebbe: per questo le richieste passano da questo piccolo intermediario su **Cloudflare Workers** (piano gratuito), che tiene la chiave segreta, accetta richieste solo dall'app e limita gli abusi.

## Messa in funzione (una volta sola, circa 5 minuti)

1. Crea un account gratuito su [dash.cloudflare.com](https://dash.cloudflare.com).
2. Vai su **Workers & Pages → Create → Create Worker**, dagli un nome (per esempio `globy`) e premi **Deploy**.
3. Premi **Edit code**, cancella il codice di esempio, incolla il contenuto di `globy-proxy.js` e premi **Deploy**.
4. Torna al Worker: **Settings → Variables and Secrets → Add**, tipo **Secret**, nome `GROQ_API_KEY`, valore la tua chiave di Groq. Salva.
5. Copia l'indirizzo del Worker (tipo `https://globy.<tuo-nome>.workers.dev`) e mettilo nella costante `GLOBY_API` dell'app.

Se vuoi provare l'app anche da un altro indirizzo (per esempio in locale), aggiungi una variabile normale `ALLOWED_ORIGINS` con gli indirizzi separati da virgola.

## Limiti

- Groq gratuito: per ogni modello circa 30 richieste al minuto, 1.000 al giorno e 8.000 token al minuto. Ogni domanda a Globy usa una o due richieste.
- L'intermediario concede 15 richieste al minuto per indirizzo IP.
- Se Groq non risponde, Globy usa da solo le risposte rapide dell'app.
