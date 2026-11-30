// Recipe buckets: each person's own list of dishes ("primary") and a list of ideas to try
// ("recommended"), and the week plan built from them. Pure functions over plain data, so they run
// in node tests too.
//
// - A bucket item is { id, who, meal, title, needs, ready, addon, served, bucket, recipeId? }.
//   `needs` are what it takes from the kitchen, `ready` what must be made ahead ("cooked rice",
//   "pasta sauce", "homemade cookies"): the dish is planned only when the kitchen shows it.
//   A need can list choices with "|" ("jelly|jam"): any one of them is enough.
// - who is "kid" (the school-going child), "baby", or "adults". The kid's dinner is the adults'
//   dinner, so the kid has no dinner bucket.
// - The week plan goes down each slot's primary bucket first (ready ones, in the parent's order,
//   the one used least this week first and never the same as yesterday when there is another),
//   then a primary dish one or two items short (to buy), then the recommended bucket. When none
//   fits, the slot is a gap with suggestions and the reason.

import { normName, aisleFor } from "./shopping.js";
import { checkRecipe } from "./safety.js";
import { addDays, isSchoolDay } from "./dates.js";

export const BUCKET_WHO = ["kid", "baby", "adults"];
export const BUCKET_MEALS = {
  kid: ["breakfast", "lunchbox", "snack"],
  baby: ["breakfast", "lunch", "snack", "dinner"],
  adults: ["breakfast", "lunch", "dinner"],
};
// The calendar slot each bucket meal fills.
export const SLOT_FOR = {
  kid: { breakfast: "kid_breakfast", lunchbox: "kid_lunchbox", snack: "kid_snack" },
  baby: { breakfast: "baby_breakfast", lunch: "baby_lunch", snack: "baby_snack", dinner: "baby_dinner" },
  adults: { breakfast: "adult_breakfast", lunch: "adult_lunch", dinner: "family_dinner" },
};
// "hidden" holds the book ideas the parent said are not for us, so they are not offered again.
export const BUCKET_KINDS = ["primary", "recommended", "hidden"];
// How many days a week the add-on side (nuggets) goes in the lunchbox, at most.
export const ADDON_DAYS = 3;
// A primary dish this many items short (or fewer) is still planned, with the items to buy.
export const MAX_SHORT = 2;
// A batch made ahead (laddu, cookies, idli batter, cooked rice) lasts this many days of a plan.
export const MADE_AHEAD_USES = 3;

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const list = (v) => (Array.isArray(v) ? v : String(v || "").split(/[,\n]/)).map((s) => String(s).trim()).filter(Boolean);

// The lists the parent gave, to start from. Ids are fixed so two phones starting at once end up
// with the same items, not two copies. Names of the children are not here: they live in Profile.
const S = (who, meal, title, needs = [], extra = {}) => ({ id: `bk-${who}-${meal}-${slug(title)}`, who, meal, title, needs, ready: [], addon: false, served: "", bucket: "primary", ...extra });
export function starterBuckets() {
  const list = [
    S("kid", "lunchbox", "Egg corn rice", ["egg", "corn|sweet corn"], { ready: ["cooked rice"] }),
    S("kid", "lunchbox", "Idly", [], { ready: ["idli/dosa batter"] }),
    S("kid", "lunchbox", "Peanut butter and jelly sandwich", ["bread", "peanut butter", "jelly|jam"]),
    S("kid", "lunchbox", "Quesadillas", ["flour tortilla|corn tortilla", "cheese|cheddar cheese|mozzarella"]),
    S("kid", "lunchbox", "Cucumber cheese spread sandwich", ["bread", "cucumber", "cheese spread|cream cheese"]),
    S("kid", "lunchbox", "Waffles (premix) with fruit", ["waffle mix|pancake mix", "banana|strawberry|blueberry|apple|kiwi|orange|grapes"]),
    S("kid", "lunchbox", "Mac and cheese", ["macaroni|mac and cheese|pasta", "cheese|cheddar cheese"]),
    S("kid", "lunchbox", "Pasta", ["pasta|penne|macaroni"], { ready: ["pasta sauce"] }),
    S("kid", "lunchbox", "Nuggets", ["nuggets|chicken nuggets"], { addon: true }),
    S("kid", "snack", "Cheese with nuts", ["cheese|cheddar cheese|cheese stick", "nuts|almond|cashew|walnut|pistachio"], { nutFreeSwap: { title: "Cheese with sunflower seeds", needs: ["cheese|cheddar cheese|cheese stick", "sunflower seeds|pumpkin seeds|crackers"] } }),
    S("kid", "snack", "Cookie", [], { ready: ["homemade cookies"] }),
    S("kid", "snack", "Laddu", [], { ready: ["laddu"] }),
    S("kid", "snack", "Orange with nuts", ["orange|mandarin|clementine", "nuts|almond|cashew|walnut|pistachio"], { nutFreeSwap: { title: "Orange", needs: ["orange|mandarin|clementine"] } }),
    S("kid", "snack", "Packed Costco snack (bar or goldfish)", ["granola bar|goldfish|snack bar"], { store: "Costco" }),
    S("baby", "breakfast", "Banana", ["banana"], { served: "ripe banana, mashed" }),
    S("baby", "breakfast", "Kiwi", ["kiwi"], { served: "ripe kiwi, mashed" }),
    S("baby", "breakfast", "Pear", ["pear"], { served: "ripe pear, peeled and mashed (steam it if it's firm)" }),
    S("baby", "breakfast", "Apple", ["apple"], { served: "apple, peeled, steamed soft and mashed" }),
    S("baby", "lunch", "Rice", ["rice"], { served: "soft-cooked rice mashed with dal and ghee" }),
    S("baby", "dinner", "Atukulu with yogurt", ["poha", "curd"], { served: "poha soaked soft and mashed with plain yogurt" }),
    S("baby", "dinner", "Oats with yogurt", ["rolled oats", "curd"], { served: "oats cooked soft, cooled and mixed with plain yogurt" }),
  ];
  return list.map((i, n) => ({ ...i, order: n + 1 }));
}

// What is wrong with the add/edit form, as messages for the parent. Empty when it can be saved.
export function bucketItemProblems(f = {}, items = [], { id = "" } = {}) {
  const out = [];
  if (!String(f.title || "").trim()) out.push("Give the dish a name.");
  const same = (items || []).find((i) => i.id !== id && i.who === f.who && i.meal === f.meal && i.bucket !== "hidden" && sameDish(i.title, f.title));
  if (same) out.push(`${same.title} is already ${same.bucket === "primary" ? "on this list" : "in the ideas"}.`);
  if (!BUCKET_WHO.includes(f.who)) out.push("Pick who it is for.");
  else if (!BUCKET_MEALS[f.who].includes(f.meal)) out.push("Pick the meal it is for.");
  return out;
}

// The form's fields as a bucket item. `prev` keeps its id when editing.
export function bucketItemFrom(f, { prev = null, now = new Date() } = {}) {
  const who = BUCKET_WHO.includes(f.who) ? f.who : "adults";
  const meal = BUCKET_MEALS[who].includes(f.meal) ? f.meal : BUCKET_MEALS[who][0];
  const item = {
    id: prev?.id || `bk-${who}-${meal}-${slug(f.title) || "dish"}-${now.getTime().toString(36)}`,
    who, meal,
    title: String(f.title || "").trim().slice(0, 80),
    // A dish typed with nothing it takes ("Mango") needs itself, so it is planned only when it's in.
    needs: (list(f.needs).length || list(f.ready).length || f.recipeId || prev?.recipeId ? list(f.needs) : [String(f.title || "").trim().toLowerCase()]).slice(0, 12).map((s) => s.slice(0, 80)),
    ready: list(f.ready).slice(0, 4).map((s) => s.slice(0, 60)),
    addon: meal === "lunchbox" && !!f.addon,
    served: String(f.served || "").trim().slice(0, 120),
    bucket: BUCKET_KINDS.includes(f.bucket) ? f.bucket : "primary",
    order: prev?.order ?? (Number(f.order) || now.getTime() / 1e10),
  };
  if (prev?.recipeId || f.recipeId) item.recipeId = prev?.recipeId || f.recipeId;
  return item;
}

// Only well-formed items survive (old, hand-edited or synced data).
export function cleanBuckets(v) {
  if (!Array.isArray(v)) return null;
  return v.filter((i) => i && typeof i === "object" && typeof i.id === "string" && typeof i.title === "string" && BUCKET_WHO.includes(i.who) && BUCKET_MEALS[i.who].includes(i.meal))
    .map((i) => ({ ...i, needs: list(i.needs), ready: list(i.ready), bucket: BUCKET_KINDS.includes(i.bucket) ? i.bucket : "primary", addon: !!i.addon, served: String(i.served || "") }));
}

// One bucket, in the parent's order (the `order` number, so two phones' reorders merge).
export const bucketOf = (items, who, meal, kind = "primary") => (items || []).filter((i) => i.who === who && i.meal === meal && i.bucket === kind)
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.title.localeCompare(b.title));

// The next order number at the end of a bucket.
export const nextOrder = (items, who, meal) => Math.max(0, ...bucketOf(items, who, meal).map((i) => i.order ?? 0)) + 1;

// Moves an item one place up (-1) or down (+1) in its bucket by swapping order numbers.
export function reorder(items, id, delta) {
  const it = (items || []).find((i) => i.id === id);
  if (!it) return false;
  const list = bucketOf(items, it.who, it.meal, it.bucket);
  list.forEach((x, n) => { x.order = n + 1; });
  const at = list.indexOf(it), to = at + delta;
  if (to < 0 || to >= list.length) return false;
  [list[at].order, list[to].order] = [list[to].order, list[at].order];
  return true;
}

// Moves an item between primary and recommended. Returns the item (or null).
export function moveItem(items, id, kind) {
  const it = (items || []).find((i) => i.id === id);
  if (!it || !BUCKET_KINDS.includes(kind)) return null;
  if (kind === "primary" && it.bucket !== "primary") it.order = nextOrder(items, it.who, it.meal);
  it.bucket = kind;
  return it;
}

// ---------- the kitchen ----------
// A set of kitchen names that answers "is this in?" for a need, by plain name or as a word in a
// longer kitchen name ("cheddar cheese" covers "cheese", "frozen chicken nuggets" covers "nuggets").
export function kitchenOf(names) {
  const set = new Set();
  for (const n of names || []) {
    const k = normName(typeof n === "string" ? n : n?.name);
    if (!k) continue;
    set.add(k);
    if (k.endsWith("s")) set.add(k.slice(0, -1));
  }
  const all = [...set];
  const hasName = (n) => {
    if (!n) return false;
    if (set.has(n) || set.has(n.replace(/e?s$/, ""))) return true;
    // Only as the last word of a longer name: "cheddar cheese" is cheese and "frozen chicken nuggets"
    // is nuggets, but "pasta sauce" isn't pasta and "banana chips" aren't bananas.
    const re = new RegExp(`(^|[\\s/-])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(e?s)?$`);
    return all.some((k) => re.test(k));
  };
  // By the shopping list's name ("jam" is "mixed berry jam" there) and as typed ("jam" in "mixed fruit jam").
  const hasOne = (name) => hasName(normName(name)) || hasName(String(name || "").toLowerCase().trim());
  // A dish typed by name only ("Ragi porridge") is in when a kitchen name starts with its first word.
  const first = (w) => String(w).toLowerCase().split(/[^a-z]+/).filter(Boolean)[0] || "";
  const hasDish = (title) => hasOne(title) || (!!first(title) && all.some((k) => first(k) === first(title)));
  return { has: (need) => String(need).split("|").some((alt) => hasOne(alt.trim())), hasDish, size: set.size };
}

// What an item is short of: { missing: [needs not in], notReady: [make-ahead items not in] }.
// A need's first choice is the one shown ("corn|sweet corn" is short of "corn").
export function shortOf(item, kitchen) {
  const first = (n) => String(n).split("|")[0].trim();
  // A dish of the parent's with nothing listed needs itself ("Mango"), so it isn't always "ready".
  const named = !((item.needs || []).length || (item.ready || []).length || item.recipeId || item.fromApp);
  if (named) return { missing: (kitchen.hasDish || kitchen.has)(item.title) ? [] : [String(item.title || "").toLowerCase()], notReady: [] };
  return {
    missing: (item.needs || []).filter((n) => !kitchen.has(n)).map(first),
    notReady: (item.ready || []).filter((n) => !kitchen.has(n)).map(first),
  };
}

// Firm foods the baby gets only when "served as" says how they are made soft. "Ripe" is enough for
// a pear, not for an apple; grapes must be quartered or squashed.
const COOKED = /\b(steam|cook|boil|stew|bak|pur[eé]e|mash|grat)/;
const FIRM_FOODS = [
  [/apple/i, COOKED],
  [/pear/i, /\b(ripe|steam|cook|boil|stew|bak|pur[eé]e|mash|grat)/],
  [/poha|atukulu|aval/i, /\b(soak|cook|boil|mash|pur[eé]e|porridge)/],
  [/carrot|beetroot|sweet potato/i, COOKED],
  [/cucumber/i, /\b(grat|pur[eé]e|peel\w* and mash)/],
  [/grapes?/i, /\b(quarter|squash|mash|pur[eé]e)/],
].map(([re, soft]) => Object.assign([re], { soft }));
const FIRM_RE = /\b(apple|pear|poha|atukulu|aval|carrot|beetroot|sweet potato|cucumber|grapes?)\b/i;

// Is the dish safe for who eats it, as typed (title, needs, how it is served)? A baby item is
// checked with the baby rules (and what it is "served as"), the school lunchbox and snack box
// with the nut-free rule when the school is nut-free.
export function itemSafety(item, { schoolNutFree = false } = {}) {
  // The grown-ups' breakfast is theirs alone; their lunch and dinner are the older child's too.
  if (item.who === "adults" && item.meal === "breakfast") return { safe: true, errors: [], warnings: [] };
  const recipe = {
    title: item.title,
    ingredients: [...(item.needs || []), ...(item.ready || [])].map((n) => ({ name: String(n).split("|")[0].trim() })),
    steps: item.served ? [item.served] : [],
    texture: item.who === "baby" ? item.served : "",
  };
  const age = item.who === "baby" ? "baby" : "kid";
  const school = item.who === "kid" && (item.meal === "lunchbox" || item.meal === "snack");
  const res = checkRecipe(recipe, { age, lunchbox: school, schoolNutFree });
  if (item.meal === "snack") for (const e of res.errors) e.message = e.message.replace("the lunchbox", "the snack box");
  // Firm raw fruit and dry flakes are choking risks the word rules don't see: the baby gets them
  // only when "served as" says they are made soft (steamed, soaked, mashed, grated, ripe).
  const firm = `${item.title} ${(item.needs || []).join(" ")}`.match(FIRM_RE);
  // "not cooked", "uncooked", "no steaming" don't count as making it soft.
  const served = String(item.served || "").toLowerCase().replace(/\b(?:not|no|never|without|isn'?t|un)\s*[a-z]+/g, " ");
  if (age === "baby" && firm && !item.recipeId && !FIRM_FOODS.find(([re]) => re.test(firm[1])).soft.test(served)) {
    res.errors.push({ rule: "served-as", message: `Raw ${firm[1].toLowerCase()} is a choking risk for the baby: say how it is made soft (steamed and mashed, soaked, grated).`, match: firm[1] });
    res.safe = false;
  }
  return res;
}

// Two names for the same dish: "Egg corn fried rice" and "Egg corn rice", "Mini idlis" and
// "Idly", "Cream cheese cucumber sandwich" and "Cucumber cheese spread sandwich".
const STOP = new Set(["with", "and", "the", "a", "of", "in", "mini", "soft", "easy", "quick", "mild", "fried", "style", "home", "made", "homemade"]);
const tokens = (t) => new Set(String(t || "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/idly|iddli/g, "idli").split(/[^a-z]+/)
  .map((w) => (w.length > 3 ? w.replace(/(es|s)$/, "") : w)).filter((w) => w && !STOP.has(w)));
export function sameDish(a, b) {
  const x = tokens(a), y = tokens(b);
  if (!x.size || !y.size) return false;
  const [small, big] = x.size <= y.size ? [x, y] : [y, x];
  const common = [...small].filter((w) => big.has(w)).length;
  // A one-word dish matches a name that starts with it: "Idly" is "Mini idlis with ghee", but
  // "Rice" is not "Curd rice mash" or "Lemon rice".
  if (small.size === 1) return common === 1 && [...big][0] === [...small][0];
  return common / small.size >= 0.75;
}

// ---------- recommended from the recipe book ----------
const BOOK_WHO = { kid: "kid", baby: "baby", adults: "family" };
// Book recipes for a bucket's meal, as recommended items (not stored: worked out from the book).
// The school lunchbox takes the kid's lunch recipes too; the kid's breakfast takes family breakfasts.
export function bookIdeas(library, who, meal, { taken = new Set(), staples = [] } = {}) {
  const forWho = BOOK_WHO[who];
  const staple = kitchenOf(staples);
  const fits = (r) => (r.forWhom === forWho || (who === "kid" && meal === "breakfast" && r.forWhom === "family" && r.mealType === "breakfast"))
    && (r.mealType === meal || (meal === "lunchbox" && r.mealType === "lunch") || (who === "adults" && meal === "lunch" && r.mealType === "dinner"))
    && !r.leftover;
  return (library || []).filter(fits).filter((r) => !taken.has(r.id)).map((r) => ({
    id: `book-${r.id}`,
    recipeId: r.id,
    who, meal,
    title: r.title,
    needs: [...new Set((r.ingredients || []).filter((i) => i.unit !== "pinch").map((i) => normName(i.name)).filter((n) => n && !/^(water|salt|oil|turmeric)$/.test(n) && !/^leftover\b/.test(n) && !staple.has(n)))],
    ready: [],
    addon: false,
    served: who === "baby" ? String(r.texture || "") : "",
    bucket: "recommended",
    fromBook: true,
  }));
}

// The recommended bucket shown for a person's meal: the parent's own recommended items, then the
// book's ideas, the ones the kitchen can make (fewest short) first.
export function recommendedFor(items, library, who, meal, { kitchen, staples = [], limit = 10 } = {}) {
  const mine = bucketOf(items, who, meal, "recommended");
  // Book recipes already in a list, or hidden ("not for us"), for this person and meal.
  const taken = new Set((items || []).filter((i) => i.recipeId && i.who === who && i.meal === meal).map((i) => i.recipeId));
  const mineAll = (items || []).filter((i) => i.who === who && i.meal === meal && i.bucket !== "hidden");
  const book = bookIdeas(library, who, meal, { taken, staples }).filter((r) => !mineAll.some((i) => sameDish(i.title, r.title)));
  const short = (i) => (kitchen ? shortOf(i, kitchen).missing.length + shortOf(i, kitchen).notReady.length * 2 : 0);
  book.sort((a, b) => short(a) - short(b) || a.title.localeCompare(b.title));
  return [...mine, ...book].slice(0, Math.max(limit, mine.length));
}

// A book idea moved into the primary bucket: stored as the parent's own item, linked to the recipe.
export function promoteBookIdea(idea, items = [], kind = "primary") {
  const out = { ...idea, id: `bk-${idea.who}-${idea.meal}-${slug(idea.recipeId || idea.title)}`, bucket: kind, order: nextOrder(items, idea.who, idea.meal) };
  delete out.fromBook;
  return out;
}

// ---------- the week plan ----------
// Which bucket meals a date has: the lunchbox only on school days (Mon–Fri); on other days the kid
// eats the adults' lunch.
export function mealsOn(key) {
  const out = [];
  for (const who of BUCKET_WHO) for (const meal of BUCKET_MEALS[who]) {
    if (meal === "lunchbox" && !isSchoolDay(key)) continue;
    out.push({ who, meal, slot: SLOT_FOR[who][meal] });
  }
  return out;
}

// How far back the rotation looks for what each slot had, so it carries on across weeks.
export const HISTORY_DAYS = 28;
const RICE_DISH = /\b(rice|pulao|pulav|biryani|annam|bath|pongal)\b/i;

// Plans `dates` (in order) from the buckets.
//   items:     all bucket items
//   kitchen:   kitchenOf(pantry + freezer + staples)
//   recommended(who, meal): the recommended list for a slot (see recommendedFor)
//   days:      the calendar's days; meals already planned there are kept and count as used, and
//              the 28 days before the first date set where each slot's rotation carries on
//   allowed(item): extra check from the app (a child's Never-use list); a string is the reason it's not
//   fallback(slot, key): an idea from the app's usual suggestions when no bucket has one
// Returns { days: { date: { slot: entry } }, shopping: [{ name, for }], prep: [{ item, text }] }, where entry is
//   { kind: "primary" | "short" | "suggestion" | "planned" | "gap", item?, missing?, addon?, reason?, skipped?, closest? }
export function planWeek({ dates, items, kitchen, recommended = () => [], days = {}, schoolNutFree = false, allowed = () => true, fallback = null }) {
  const out = { days: {}, shopping: [], prep: [] };
  const uses = new Map();        // item id -> times used in these dates
  const lastOn = new Map();      // item id -> date it was last used (history included)
  let addons = 0;
  const use = (id, key) => { uses.set(id, (uses.get(id) || 0) + 1); lastOn.set(id, key); };
  // Where the rotation left off: the bucket dishes planned in the weeks before.
  if (dates.length) {
    for (let n = HISTORY_DAYS; n >= 1; n--) {
      const k = addDays(dates[0], -n);
      for (const m of Object.values(days?.[k]?.meals || {})) if (m?.bucketId) lastOn.set(m.bucketId, k);
      for (const m of Object.values(days?.[k]?.meals || {})) if (m?.addonId) lastOn.set(m.addonId, k);
    }
  }
  const why = (i) => {
    const s = itemSafety(i, { schoolNutFree });
    if (!s.safe) return s.errors[0]?.message || "not safe as written";
    const a = allowed(i);
    return typeof a === "string" ? a : a === false ? "not for this child" : "";
  };
  for (const key of dates) {
    const yesterday = addDays(key, -1);
    const plan = (out.days[key] = {});
    // Rice cooked for last night's dinner counts as cooked rice today.
    const lastDinner = days?.[yesterday]?.meals?.family_dinner?.title || out.days[yesterday]?.family_dinner?.item?.title || "";
    const riceFromDinner = RICE_DISH.test(lastDinner);
    const has = (n) => kitchen.has(n) || (riceFromDinner && /cooked rice|leftover rice/.test(n));
    const k = { has, hasDish: (t) => kitchen.hasDish?.(t) || has(t) };
    const takenToday = new Set(Object.values(days?.[key]?.meals || {}).map((m) => m?.bucketId).filter(Boolean));
    for (const { who, meal, slot } of mealsOn(key)) {
      const already = days?.[key]?.meals?.[slot];
      if (already?.title) {
        plan[slot] = { kind: "planned", title: already.title };
        if (already.bucketId) use(already.bucketId, key);
        if (already.addonId) { use(already.addonId, key); addons++; }
        continue;
      }
      // At a nut-free school a dish with a nut-free swap goes as the swap (cheese with sunflower seeds).
      const primary = bucketOf(items, who, meal, "primary").map((i) => (schoolNutFree && i.nutFreeSwap && (meal === "lunchbox" || meal === "snack") && !itemSafety(i, { schoolNutFree }).safe
        ? { ...i, title: i.nutFreeSwap.title, needs: i.nutFreeSwap.needs || i.needs, swappedFrom: i.title } : i));
      const mains = primary.filter((i) => !i.addon);
      const skipped = [];
      // Round the bucket: the dish waited longest (never planned first), in the parent's order;
      // yesterday's dish last, so a one-dish bucket (rice every day) still repeats.
      const order = (list) => list
        .map((i, at) => ({ i, at, last: lastOn.get(i.id) || "", y: lastOn.get(i.id) === yesterday }))
        .sort((a, b) => a.y - b.y || a.last.localeCompare(b.last) || a.at - b.at)
        .map((x) => x.i);
      const fits = [];
      const shortOnes = [];
      for (const i of mains) {
        if (takenToday.has(i.id)) continue;
        const bad = why(i);
        if (bad) { skipped.push({ item: i, why: bad }); continue; }
        const s = shortOf(i, k);
        // Something made ahead (laddu, cookies, cooked rice) runs out: at most MADE_AHEAD_USES days a week.
        if (i.ready?.length && (uses.get(i.id) || 0) >= MADE_AHEAD_USES) { skipped.push({ item: i, why: "already planned enough this week", missing: [] }); continue; }
        if (s.notReady.length) { skipped.push({ item: i, why: `needs ${s.notReady.join(", ")} ready`, missing: s.notReady }); continue; }
        if (!s.missing.length) fits.push(i);
        // A one-food item (a fruit) that isn't in the kitchen is just not there today, not "short".
        else if (s.missing.length <= MAX_SHORT && ((i.needs || []).length > 1 || i.store)) shortOnes.push({ i, missing: s.missing });
        else skipped.push({ item: i, why: `needs ${s.missing.join(", ")}`, missing: s.missing });
      }
      const done = (entry, id) => { plan[slot] = entry; use(id, key); takenToday.add(id); };
      // No repeat within `gap` days while the list has other dishes: an 8-dish list goes all week
      // without one, a 4-fruit list comes back every 4 days. A dish that is one or two things short
      // beats a repeat; a repeat beats a suggestion.
      const gap = Math.min(6, mains.length - 1);
      const recent = (i) => gap > 0 && !!lastOn.get(i.id) && lastOn.get(i.id) >= addDays(key, -gap);
      const freshFits = fits.filter((i) => !recent(i));
      const freshShort = shortOnes.filter((x) => !recent(x.i));
      const pick = order(freshFits)[0] || (!freshShort.length ? order(fits)[0] : null);
      if (pick) {
        // Dishes left out for safety (PB&J at a nut-free school) are kept, so the plan can say why.
        const entry = { kind: "primary", item: pick, skipped: skipped.filter((x) => !x.missing) };
        // The add-on side (nuggets) on a few lunchbox days, never two days running, when it's in the kitchen.
        if (meal === "lunchbox") {
          const side = primary.find((i) => i.addon && !why(i) && !shortOf(i, k).missing.length && !shortOf(i, k).notReady.length);
          if (side && addons < ADDON_DAYS && lastOn.get(side.id) !== yesterday) { entry.addon = side; addons++; use(side.id, key); }
        }
        done(entry, pick.id);
        continue;
      }
      const shortPick = order((freshShort.length ? freshShort : shortOnes).map((x) => x.i))[0];
      if (shortPick) {
        const missing = shortOnes.find((x) => x.i === shortPick).missing;
        done({ kind: "short", item: shortPick, missing, skipped: skipped.filter((x) => !x.missing) }, shortPick.id);
        for (const m of missing) out.shopping.push({ name: m, for: shortPick.title, date: key, who, store: shortPick.store || "" });
        continue;
      }
      // Nothing from the primary bucket: a recommended dish the kitchen can make, labelled a suggestion.
      const reason = !mains.length ? "The list is empty"
        : skipped.length ? `None of the list fits: ${skipped.slice(0, 3).map((x) => `${x.item.title} ${x.why}`).join("; ")}` : "None of the list fits";
      // The list's dish closest to ready, to make instead.
      const closest = skipped.filter((x) => x.missing).sort((a, b) => a.missing.length - b.missing.length)[0] || null;
      // The parent's own saved ideas first, then the app's usual pick for this meal (it knows busy
      // mornings, use-soon food and the cuisines), then the recipe book's ideas.
      const recs = order((recommended(who, meal) || []).filter((i) => !why(i) && !takenToday.has(i.id)));
      const canMake = (i) => { const s = shortOf(i, k); return !s.missing.length && !s.notReady.length; };
      const own = recs.filter((i) => !i.fromBook && canMake(i));
      if (own.length) { done({ kind: "suggestion", item: own[0], reason, skipped, closest }, own[0].id); continue; }
      // The grown-ups' lunch with nothing on their list: last night's dinner, eaten as leftovers.
      if (who === "adults" && meal === "lunch" && lastDinner) {
        const left = { id: `leftover-${slug(lastDinner)}`, who, meal, title: `Leftover ${lastDinner.replace(/\s*\(.*?\)/g, "")}`, needs: [], ready: [], served: "", bucket: "recommended" };
        done({ kind: "suggestion", item: left, reason: "Leftovers from last night's dinner", skipped, closest }, left.id);
        continue;
      }
      // Dishes of the last 6 days and today's, which the app's pick should not repeat.
      const avoid = new Set([...takenToday, ...[...lastOn].filter(([, d]) => d >= addDays(key, -6)).map(([id]) => id)]);
      const extra = fallback?.(slot, key, avoid);
      const fresh = (i) => lastOn.get(i.id) !== yesterday && (uses.get(i.id) || 0) < 2;
      const okExtra = extra && !why(extra) && !takenToday.has(extra.id);
      if (okExtra && fresh(extra)) { done({ kind: "suggestion", item: extra, reason, skipped, closest, fromApp: true }, extra.id); continue; }
      // Then, in this order: a book idea not had in the last 6 days (ready, then one or two things
      // short), and only then a repeat (the app's pick, a ready idea, a short one). Never empty while
      // something safe fits.
      const recReady = recs.filter(canMake);
      const recShortAll = recs.map((i) => ({ i, s: shortOf(i, k) })).filter(({ s }) => !s.notReady.length && s.missing.length && s.missing.length <= MAX_SHORT)
        .sort((a, b) => a.s.missing.length - b.s.missing.length);
      const newReady = recReady.find((i) => !avoid.has(i.id));
      const newShort = recShortAll.find((x) => !avoid.has(x.i.id));
      const asShort = (x) => ({ kind: "suggestion", item: x.i, missing: x.s.missing, reason, skipped, closest });
      if (newReady) { done({ kind: "suggestion", item: newReady, reason, skipped, closest }, newReady.id); continue; }
      if (newShort) { done(asShort(newShort), newShort.i.id); continue; }
      if (okExtra) { done({ kind: "suggestion", item: extra, reason, skipped, closest, fromApp: true }, extra.id); continue; }
      if (recReady.length) { done({ kind: "suggestion", item: recReady[0], reason, skipped, closest }, recReady[0].id); continue; }
      if (recShortAll.length) { done(asShort(recShortAll[0]), recShortAll[0].i.id); continue; }
      const ideas = recs.map((i) => ({ item: i, missing: [...shortOf(i, k).notReady, ...shortOf(i, k).missing] })).sort((a, b) => a.missing.length - b.missing.length).slice(0, 3);
      plan[slot] = { kind: "gap", reason, skipped, closest, ideas };
    }
  }
  // A food on a list that is served as it is (Maya's kiwi, a Costco snack) and isn't in the
  // kitchen goes on the shopping list, so it's there next week. A cooked dish typed by name
  // ("Ragi porridge") isn't something to buy, so it stays off.
  const listed = new Set(out.shopping.map((x) => normName(x.name)));
  for (const i of (items || []).filter((x) => x.bucket === "primary" && !x.addon && !x.ready?.length && (x.needs || []).length === 1)) {
    if (!dates.length || itemSafety(i, { schoolNutFree }).safe === false || typeof allowed(i) === "string") continue;
    const need = String(i.needs[0]).split("|")[0].trim();
    if (kitchen.has(i.needs[0]) || listed.has(normName(need)) || !isBuyable(need, i)) continue;
    listed.add(normName(need));
    out.shopping.push({ name: need, for: i.title, date: dates[0], who: i.who, store: i.store || "", onHand: true });
  }
  // Prep notes: a primary dish waiting on a make-ahead item ("have pasta sauce ready to plan Pasta").
  for (const i of (items || []).filter((x) => x.bucket === "primary" && x.ready?.length)) {
    const s = shortOf(i, kitchen);
    if (s.notReady.length) out.prep.push({ item: i, text: `Have ${s.notReady.join(" and ")} ready to plan ${i.title}.` });
  }
  return out;
}

// Something to buy as it is: a fruit, a vegetable, milk or curd, or a packed snack from a store.
export const isBuyable = (name, item = {}) => !!item.store || ["Fruits", "Vegetables", "Dairy & eggs"].includes(aisleFor(normName(name)));

// The plan's shopping as one line per item, with every meal it is for ("Tue: Quesadillas").
export function shoppingLines(list, dayName = (d) => d) {
  const by = new Map();
  for (const x of list || []) {
    const k = normName(x.name);
    const e = by.get(k) || { name: x.name, store: x.store || "", for: [] };
    const d = e.for.find((y) => y.dish === x.for) || (e.for.push({ dish: x.for, days: [] }), e.for.at(-1));
    // A food kept on hand for a list (Maya's kiwi) isn't for a planned day.
    if (!x.onHand && !d.days.includes(dayName(x.date))) d.days.push(dayName(x.date));
    if (x.store) e.store = x.store;
    by.set(k, e);
  }
  // "Quesadillas (Tue, Thu)".
  return [...by.values()].map((e) => ({ ...e, for: e.for.map((y) => (y.days.length ? `${y.dish} (${y.days.join(", ")})` : `${y.dish} (to have in)`)) }));
}

// A plan entry as the meal saved on the calendar.
export function mealFromEntry(entry) {
  const it = entry?.item;
  if (!it) return null;
  const title = entry.addon ? `${it.title} + ${entry.addon.title}` : it.title;
  const m = { title, forWhom: it.who === "adults" ? "family" : it.who, bucketId: it.id, fromBucket: entry.kind === "suggestion" ? "recommended" : "primary" };
  if (it.recipeId) m.recipeId = it.recipeId;
  if (entry.addon) m.addonId = entry.addon.id;
  if (it.served) m.served = it.served;
  if (entry.missing?.length) m.toBuy = entry.missing;
  return m;
}
