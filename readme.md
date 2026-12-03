# LOFT XMD

WhatsApp bot (Baileys) with 580+ commands: AI, downloaders, stickers, logo makers, games, group tools and more.
This repo is also the **bot server for LOFT HOSTING**: your website sends a customer's number here, the server returns a
pairing code, and as soon as the customer enters it in WhatsApp the bot starts and sends **YOUR BOT IS LIVE 🥳**.

## How it fits together

```
Customer  ->  LOFT HOSTING site  ->  LOFT HOSTING backend  ->  this bot server (Heroku)
                  (Vercel)               (Heroku)               POST /xmd/pair?key=PAIR_KEY
```

Every customer number becomes its own bot ("sub-bot") inside this one app.

## Deploy on Heroku

1. Put this folder in a **private** GitHub repository (the repo name does not matter, e.g. `loft-xmd-bot`).
2. On Heroku: **New → Create new app**, then **Deploy → GitHub** and connect the repo.
3. **Resources → Add-ons → Heroku Postgres** (Essential). This is what keeps customer bots linked when Heroku
   restarts the app (it restarts every day). Without it every bot is lost at each restart.
4. **Settings → Config Vars**, add:

| Name | Value |
|------|-------|
| `OWNER_NUMBER` | your WhatsApp number, digits only, e.g. `255778018545` |
| `PAIR_KEY` | a long random secret (20+ letters and numbers). Keep it private. |
| `HOSTING_URL` | your LOFT HOSTING website address (optional, shown on the bot app's home page) |
| `GROQ_API_KEY` | optional, only for the AI chat command |
| `MAX_MEMORY_MB` | optional, memory limit before the server says "full" (default: 85% of the dyno) |

   `DATABASE_URL` is added by the Postgres add-on. Do not set `SESSION`.
5. **Deploy → Deploy Branch**. When it finishes, open `https://YOUR-APP.herokuapp.com/health`. It must show `{"ok":true}`.
6. In the LOFT HOSTING **Admin → Bots**, add this bot:
   - **Pairing link:** `https://YOUR-APP.herokuapp.com/xmd/pair?key=YOUR_PAIR_KEY`
   - **Method:** `POST` (the website sends the customer's number in the request body)
   - **Stop link (optional):** `https://YOUR-APP.herokuapp.com/xmd/stop?number={number}&key=YOUR_PAIR_KEY`

   If you use a `GET` pairing link instead, write it as `https://YOUR-APP.herokuapp.com/xmd/pair?key=YOUR_PAIR_KEY&number={number}`.
7. Test with your own number from the website before you sell.

## Endpoints

| Endpoint | What it does |
|----------|--------------|
| `POST/GET /xmd/pair?key=` | body `{ "number": "2557..." }` (or `?number=`). Returns `{ "success": true, "code": "ABCD-1234" }` |
| `GET /xmd/pair-status?number=&key=` | `waiting`, `deployed`, `failed` or `none` |
| `GET/POST /xmd/stop?number=&key=` | removes the customer's bot and unlinks the device (needs `PAIR_KEY`) |
| `GET /xmd/stats` | public counters (bots, memory, `persistent`) |
| `GET /health` | uptime check |

Errors use real HTTP codes: `401` wrong key, `400` bad number, `409` number already has a bot, `503` server full or busy, `502` WhatsApp refused.

## How many customers fit on one Heroku app?

These numbers are rough estimates (measure with `/xmd/stats` while you add bots): each bot uses roughly 20-40 MB on top of about 200 MB for the app itself. A Basic dyno (512 MB) holds
around 6-10 bots, a Standard-2X (1 GB) around 20-30. When memory runs out the server answers "Server memory full"
and the website does not charge the customer. To sell more, scale the dyno or create a second copy of this app and add it as another bot in Admin.

## Check that commands still work

Commands that download or generate things use third-party APIs, and those can die at any time. To test them all from the server:

```bash
heroku run node tools/check-apis.js -a YOUR-APP
```

`OK` means alive, `DEAD` means the host no longer answers (replace or remove that command). Any bot owner can also send `.apicheck` to test the AI providers.

## Security

- With `PAIR_KEY` set, the bot's own web pages are locked and nobody can pair numbers without your website.
- Never put real keys in `config.env` or in GitHub. Use Heroku Config Vars.
- Without the Postgres add-on the logs show a warning and the stats show `"persistent": false`.

## Local run

```bash
npm install
# edit config.env, set SESSION or PAIRING_NUMBER to also run the owner bot
npm start
```

On Heroku the owner bot is skipped automatically (there is no keyboard to type a number). Customer bots do not need it.
