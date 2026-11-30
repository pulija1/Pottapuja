# Family Meal Planner

A browser app for a South Indian family with an 8-month-old and a 4-year-old who goes to school.

The recipes live in plain Markdown in [`recipes/`](recipes/README.md), readable on GitHub without the app or AI: 120+ recipes across South and North Indian, Indian American, Mexican American, American and other cuisines, with an egg breakfast for every day plus milk and nut options for the 4-year-old, and baby-safe purees and mashes.

- **Look and feel**: warm colours (terracotta, saffron, leaf green) in light and dark mode, and food pictures everywhere: each recipe, suggestion, planned meal, shopping item and freezer item gets a picture tile drawn from emoji (`public/shared/food-art.js`), so nothing is downloaded and it all works offline. To keep scrolling short, the calendar opens on one week (**Show the whole month** opens the month and is remembered), and anything used now and then is a folded one-line section with a count (the day's schedule, to-dos and reminders, the meal ideas, the kitchen, saved recipes, backup). Open sections stay open. Screenshots: [docs/screenshots/redesign/](docs/screenshots/redesign/).
- **Calendar**: tap a date to see its meals in collapsible sections for the 4-year-old, the 8-month-old and the family, plus the day's schedule and to-dos. Three chips show whether the 4-year-old's day has an **egg**, a **milk/dairy** food and **nuts**, filled in from the planned meals. Each empty day shows **suggested meals** picked from the recipe book by what is in the kitchen and the freezer, mostly from the cuisines picked in 👤 Profile, with one leftover makeover (like kari dosai for dinner) the day after a curry dinner (safety-checked for each child, and steered toward an egg at breakfast and nuts in the snack). The school lunchbox goes down the 4-year-old's lunch list in order, one a day and on into the next week, skipping chicken quesadilla when there's no chicken and idli when there's no idli batter (see [recipes/README.md](recipes/README.md#how-the-app-uses-this-book)); shuffle or swap them, then **Approve these meals** to put them into that day's plan and approve it. Each date shows whether it is approved, waiting for approval, or has nothing planned, plus a count of what is still pending (unapproved plan, reminders not done, to-dos not ticked). Editing an approved day sends it back to "waiting for approval".
- **Recipes**: **Top picks for you** shows the five easiest recipes that use the vegetables in the kitchen (and the freezer when fresh ones are low), from the cuisines picked in 👤 Profile (Telugu, Tamil, North Indian, Mexican), with **Show more** for ten more. **Leftover makeovers** turns a curry from the family dinner into a roti quesadilla, kathi roll, kari dosai or tacos. **Cook by vegetable**: tap bendakaya, vankaya or any Telugu vegetable (or two) and pick a quick fry (vepudu) or curry (kura, pulusu, pappu) from the recipe book, each saying what else to buy. List what's in the kitchen and see **Ready to cook**: recipe-book recipes you can make right now, and the ones just one item short. You can also get recipes made from it, or tick **Quick** for just one recipe ready in 20 minutes. With the AI on, Claude writes the recipes; every recipe is then checked in code for age safety (no honey, salt, sugar or whole nuts for the baby, soft textures only, nut-free school lunchboxes). Recipes that fail are dropped. Saved recipes work offline.
- **Use-by dates and cooking what runs out first**: when adding to **What's in the kitchen**, pick a **Use by** date, or leave it empty and it's estimated from how long that food keeps in the fridge (spinach and gongura about 4 days, okra 4, tomato 7, carrot 3 weeks, onion and potato a month; rice, dals and spices aren't dated). Items show the days left, anything due within 3 days is listed under **⏳ Use soon**, and tapping an item changes its date. Suggestions, top picks and **Fill the week** cook first what runs out, each item on or before its date and only once; after a date typed in by hand, later days don't count on that item. Freezer food keeps for months, so it comes last. The cuisine's staples (rice, dals, spices, oil, onion, garlic, ginger for South Indian; atta and garam masala for North Indian) count as always at home, so a recipe never waits on them (untick **🧂 Always at home** to turn that off). The logic lives in `public/shared/freshness.js`.
- **Easy breakfasts that fit a real morning**: nothing is baked or cooked for long on a school morning. Each make-ahead breakfast in the book has a **Prep ahead** line (`night before · 15 min` or `weekend · 35 min · keeps 4 days`): night-before work is kept easy (20 minutes or less), and longer work (egg muffins, parathas, burritos) is a weekend batch, suggested only on the weekdays it keeps for. Slow breakfasts (pongal, appam, shakshuka) are left for weekends. At the top of Recipes, **Easy breakfasts** groups what the kitchen can make into *ready that morning (15 min or less)*, *easy the night before* and *make on the weekend*, plus a few for the baby; with AI on, **✨ More breakfast ideas with AI** asks Claude for three more. The day panel says what to prep: on Saturday and Sunday the batches for the school week's planned breakfasts, and each evening what to make tonight for tomorrow.
- **Each child's needs**: in 👤 Profile → **Children's names and needs**, type the foods each child should never get (**Never use**, like `ragi` for the baby; Telugu names match their English ones, and a dish with it in any form is left out and flagged if planned by hand), tick what each child's food should suit (the baby: gassy tummy, iron-fortified cereal, no egg yet, no milk or curd, gets constipated; the 4-year-old: no egg, no dairy, vegetarian, picky eater, needs more iron) and add a note. Suggestions, Fill the week, Easy breakfasts and top picks follow them: a gassy baby gets no cabbage, cauliflower, broccoli or whole beans, and leans to moong dal, rice, banana and pear; with iron-fortified cereal the baby's breakfast is the cereal with fruit (and the cereal counts as at home). The recipe AI and the planning chat are told each child's needs, and anything they suggest that still breaks one (egg for a no-egg child, a gassy food) is left out and listed. The logic lives in `public/shared/preferences.js`. The AI (recipes and the week-planning chat) is told each item's use-by date, what to cook first, that the freezer is low priority and which staples are at home.
- **Air fryer and oven**: in 👤 Profile → **Cooking appliances**, pick the air fryer (two baskets like the Ninja dual zone, or one) and tick the oven. Recipes then show their air fryer or oven method with temperature and time, ⚡ Quick counts the faster appliance time, suggestions lean toward recipes the appliances can make, and AI recipes are asked to use them. With two baskets, the day panel pairs two air fryer dishes cooked at the same time (basket 1 and basket 2, press Sync so they finish together). Recipes say how in an `- **Air fryer:**` or `- **Oven:**` line; [recipes/air-fryer-and-oven.md](recipes/air-fryer-and-oven.md) has recipes made for them.
- **Shopping**: one list, grouped by aisle with big icons and store filters. Every row is a large touch target: tap it (or swipe it right) when it's in the cart and it slides into a collapsed **In the cart** section; swipe left to delete. Both show an **Undo** toast. **+ Add item** opens a sheet from the bottom with one-tap staples, a − / + quantity stepper and unit and store chips; **⋯** on a row opens its details to edit. **I'm at the store** goes full screen with bigger rows, keeps the phone screen on and ends with **Done shopping**. Ticking an item as bought adds it to the kitchen, so the next suggestions use it. Pull missing ingredients from the next 7 days of meals; quantities merge (500 g + 1 kg toor dal = 1.5 kg) and Indian names match (sooji = rava, tuvar = toor).
- **Frozen**: what is in the freezer (parathas, idli batter, peas, baby purée cubes), with how many, when it went in and a note. The oldest is at the top and anything frozen three months or more is marked **Use soon**. Tap or swipe right to take one out (the last one takes the item off the list), swipe left to delete, **⋯** to edit, and **+ Add frozen item** opens a bottom sheet with one-tap names. It replaced the old To do tab; to-dos for the kids are still added, ticked and edited on a date in the Calendar.
- **Reminders**: school events, vaccines, birthdays, with repeats, a "missed" list, and alerts while the app is open.

All data lives in the browser (localStorage), with a backup download and restore. If saving fails (storage full or blocked) a warning stays at the top until it works again, and a change made in another tab of the app is picked up instead of being overwritten. With family sync on, it is also kept in Firebase so every phone in the family sees the same data.

- **Recipe buckets** (🧺 Buckets tab): each person (the school-going child, the baby and the grown-ups) has **My list** for each meal (the dishes you make for them, in your order) and **Recommended** (ideas from the recipe book and ideas you saved, the ones the kitchen can make first; ＋ Add puts one on your list, ✕ means "not for us"). It starts from the family's own lists (lunchbox, snack box, the baby's fruit, rice, atukulu or oats with yogurt). A dish can say what it takes from the kitchen and what must be ready first ("cooked rice", "pasta sauce", "homemade cookies"): it is planned only when the kitchen shows it (rice from last night's dinner counts), and a side like nuggets can be an add-on. **This week from your buckets** shows the plan: every meal from that person's list first, going round it (carrying on from last week), a dish one or two things short kept with them to buy (🛒 adds them to shopping), and a 💡 suggestion only when nothing on the list fits, with the reason (PB&J left out at a nut-free school). The older child's dinner is the family dinner, the lunchbox is Monday to Friday, and with buckets on the day panel also has the grown-ups' breakfast and lunch. With **Plan from my buckets** ticked (the default), 📋 Fill the week plans from the lists; untick it for the kitchen planner. Baby dishes are checked as they are added (raw apple, pear or poha is refused until "served as" says steamed, mashed or soaked), and so is each child's Never-use list. Names and ages can be typed at the top of the tab. The logic lives in `public/shared/buckets.js`.
- **Family recipes**: in Recipes, the folded **👪 Family recipes** section holds the family's own house recipes for the kids or the whole family, with **＋ Add a family recipe** and ✏️ Edit (and Delete with Undo). Suggestions and **Fill the week** use them first for their meal, once a week each (a whole-family breakfast, lunch or snack goes to the 4-year-old's meal), still safety-checked for each child. After 3 approved weeks (5+ approved days each, Sunday to Saturday) new weeks are built from the meals approved in them; before that the usual kitchen suggestions are used. Within a week, a vegetable already used on another day goes behind new ones. The logic lives in `public/shared/family-recipes.js`.
- **Plan a whole week**: under the calendar, **📋 Fill the week from the kitchen** puts the kitchen suggestions into every empty meal of the week on screen (today on), a day at a time so nothing repeats two days running (Undo in the toast). No AI needed. **💬 Plan the week with AI** opens a chat with Claude (needs a Claude API key, see below): ask "plan this week", then "no eggs this week" or "swap Tuesday's dinner", and the meals go straight onto the calendar, waiting for approval. Claude picks from the recipe book first (by kitchen and freezer stock, cuisines and appliances) and only makes up a dish when nothing fits. Every change is checked by the app before it lands: baby and 4-year-old safety rules, the nut-free lunchbox and snack box, no lunchbox at weekends, nothing before today; anything that fails is listed as left out. Each answer has its own Undo. The prompt, answer schema and checks live in `public/shared/plan-chat.js`; the rules and recipe book are cached, so follow-up messages cost less.

### Family sync (Firebase)

Sign in with Google, start a family space, and add the rest of the family by their Google email; their phone shows who started the space and asks before joining. Every change saves on its own and shows on the other phones within seconds; with no signal the app works from the phone's copy and catches up later. Each write is a Firestore transaction that merges this phone's edit into the cloud's current value, so two phones changing the same list, day or item at once both keep their changes. Only people listed in the family space can read or change its data (see `firestore.rules`). The first time a phone signs in, its own data is added to the family's: nothing is thrown away. **Export backup** downloads a copy at any time. (This replaces the earlier GitHub check-in.)

Setup (once, free): [docs/firebase-setup.md](docs/firebase-setup.md). Until `public/firebase-config.js` has a project in it, the app works on one device as before.

- `public/cloud.js`: Google sign-in, the family space, and the Firestore listener and writes.
- `public/shared/cloud-sync.js`: how the data is split into documents (a field per item) and the merge: inside objects key by key, lists of items by id, the kitchen and store lists as sets.
- `npm run test:firebase`: rules tests and two-phone sync tests against the Firebase emulator (Java 21).

### AI recipes on GitHub Pages (your own Claude API key)

GitHub Pages has no server, so the site can't hold an API key. Instead, tap the AI chip or 👤 → **Claude API key**, and paste a key from [console.anthropic.com](https://console.anthropic.com/settings/keys) → API Keys (Profile shows the three steps and a **🔑 Get a Claude key** button). A Claude.ai subscription doesn't include API use; the API is billed separately. The key is kept only in that browser (never synced to the family or put in backups), and the browser calls Claude directly with the same prompt, answer schema and age-safety screening as the server (`public/shared/ai-prompt.js`). Set a monthly spend limit in the Console. When the site has its own AI server, that is used first.

## Run it

```bash
npm install
ANTHROPIC_API_KEY=sk-ant-... npm start      # AI recipes on, http://localhost:3000
npm run start:mock                          # no key needed: AI answers come from the recipe book in recipes/
npm test                                    # unit and API tests (node:test)
npm run test:e2e                            # browser tests (Playwright, Chromium)
```

### Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `AI_MODE` | `live` if `ANTHROPIC_API_KEY` is set, else `off` | `live` calls Claude, `mock` returns built-in recipes with no network, `off` makes `/api/recipes` answer 503 |
| `ANTHROPIC_API_KEY` | | Claude API key (server side only, never sent to the browser) |
| `CLAUDE_MODEL` | `claude-opus-5-5` | Model used for recipes |
| `AI_TIMEOUT_MS` | `40000` | Server-side timeout for the AI call |
| `AI_PER_MINUTE` | `10` | Live AI requests allowed per visitor (IP address) per minute; more get 429 and the app falls back to the recipe book |
| `PORT` | `3000` | |

### When the AI or the server is down

The app never depends on the AI. If `/api/recipes` fails, times out (50 s in the browser and 40 s on the server, with a Cancel button), or the server can't be reached at all (for example when the `public/` folder is opened from GitHub Pages), the Recipes tab shows the best matches from the recipe book (`recipes/*.md`) and says why. The calendar, shopping list, to-dos and reminders are fully local and keep working offline.

## For testers

- `?today=YYYY-MM-DD` in the URL pins "today", e.g. `http://localhost:3000/?today=2026-10-22`.
- Key elements carry `data-testid` attributes (`approve-day`, `day-status` with `data-status`, `cal-day-YYYY-MM-DD` with `data-status` and `data-pending`, `generate-recipes`, `recipe-card` with `data-safe`, `shop-item`, `shop-fab`, `shop-more`, `shop-cart`, `store-mode`, `todo-item`, `frozen-item`, `frozen-fab`, `toast-undo`, `meal-group-kid`, `day-suggestions`, `suggest-approve`, `rem-add`, …).
- `window.__mealPlanner` exposes the live state in the browser console.
- The recipe book can be checked with `npm test`: every recipe in `recipes/*.md` must parse and pass the age-safety rules (`tests/recipe-book.test.js`).
- Pure logic is in `public/shared/` and can be unit tested directly:
  - `safety.js`: `checkRecipe(recipe, { age: "baby" | "kid", lunchbox })`, `checkForAudience(recipe)`
  - `plan.js`: `pendingFor(state, date, today)`, `dayStatus`, `approveDay`, `markEdited`
  - `shopping.js`: `mergeItems`, `normName`, `aisleFor`, `missingFromPantry`
  - `dates.js`: local date keys (no UTC conversions), `monthGrid`, `occurrences`
  - `recipe-book.js`: `parseRecipeMarkdown(markdown, file)`, `parseIngredient(line)`, `nutritionTags(recipe)`
  - `recipes.js`: `LIBRARY` (loaded from `recipes/*.md`), `readyToCook(pantry, { maxMissing })`, `suggestFromLibrary(pantry, { appliances })`
  - `appliances.js`: `ownedAppliances(settings)`, `parseApplianceLine`, `fastestMinutes(recipe, owned)`, `basketPairs(recipes, settings)`
- API: `GET /api/health` → `{ ok, ai, model }`; `POST /api/recipes` with `{ ingredients: string[], forWhom: "baby"|"kid"|"family"|"both", mealType, notes, count }` → `{ recipes, rejected, mode, ms }`, or 503 `{ error }` when the AI is unavailable.

## Layout

```
./
  recipes/            the family recipe book, plain Markdown (see recipes/README.md)
  server.js           static files + /api routes (Node, no framework); serves recipes/ at /recipes/
  lib/ai.js           Claude call with structured output, mock/off modes, safety screening
  public/             the browser app (plain ES modules, no build step)
    app.js            UI
    store.js          localStorage persistence
    shared/           pure logic shared by server, browser and tests
      recipe-book.js  reads the Markdown recipe book
      recipes.js      loads the book (from disk in Node, over HTTP in the browser) and matches it to the pantry
      freshness.js    use-by dates (typed in or estimated fridge life), what to cook first, cuisine staples
      preferences.js  each child's needs from Profile, and what they leave out or lift
      food-art.js     the emoji picture and colour for a dish or grocery item
      dataset.js      grocery items with regional names, generated from the research dataset
  scripts/import-dataset.mjs   regenerate dataset.js: node scripts/import-dataset.mjs path/to/indian-groceries-recipes.json
  tests/              node:test unit tests
```
