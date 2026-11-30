// Recipe buckets: each person's lists and the week planned from them (public/shared/buckets.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { starterBuckets, kitchenOf, shortOf, planWeek, itemSafety, bucketOf, reorder, moveItem, recommendedFor, promoteBookIdea, mealFromEntry, cleanBuckets, bucketItemFrom, bucketItemProblems, mealsOn } from "../public/shared/buckets.js";
import { LIBRARY } from "../public/shared/recipes.js";
import { defaultState } from "../public/store.js";
import { encode, decodeInto } from "../public/shared/cloud-sync.js";

const WEEK = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];   // Mon to Sun
const SCHOOL = WEEK.slice(0, 5);
const plan = (pantry, opts = {}) => {
  const items = opts.items || starterBuckets();
  const kitchen = kitchenOf(pantry);
  return planWeek({ dates: opts.dates || WEEK, items, kitchen, recommended: (w, m) => recommendedFor(items, LIBRARY, w, m, { kitchen, limit: 40 }), ...opts });
};
const titles = (p, slot, dates = WEEK) => dates.map((d) => p.days[d][slot]?.item?.title || p.days[d][slot]?.kind || "");

test("BKT-01 the starter lists: fixed ids, every person and meal, nuggets an add-on", () => {
  const a = starterBuckets(), b = starterBuckets();
  assert.deepEqual(a.map((i) => i.id), b.map((i) => i.id));
  assert.equal(new Set(a.map((i) => i.id)).size, a.length);
  assert.equal(bucketOf(a, "kid", "lunchbox").filter((i) => !i.addon).length, 8);
  assert.ok(bucketOf(a, "kid", "lunchbox").find((i) => i.title === "Nuggets").addon);
  assert.deepEqual(bucketOf(a, "baby", "breakfast").map((i) => i.title), ["Banana", "Kiwi", "Pear", "Apple"]);
  for (const i of a) assert.ok(itemSafety(i).safe, `${i.title} is safe as seeded`);
});

test("BKT-02 lunchboxes come from the list first, in order, none repeated in the school week", () => {
  const p = plan(["idli/dosa batter", "flour tortilla", "cheese", "bread", "cucumber", "cream cheese", "peanut butter", "jam", "macaroni", "egg", "corn", "cooked rice"]);
  const box = titles(p, "kid_lunchbox", SCHOOL);
  assert.equal(new Set(box).size, 5, box.join(" | "));
  assert.ok(SCHOOL.every((d) => p.days[d].kid_lunchbox.kind === "primary"));
  assert.equal(box[0], "Egg corn rice");
  // No lunchbox at the weekend.
  assert.equal(p.days["2026-12-05"].kid_lunchbox, undefined);
  assert.ok(!mealsOn("2026-12-06").some((m) => m.slot === "kid_lunchbox"));
});

test("BKT-03 only-when-ready dishes wait for the kitchen; rice from last night's dinner counts", () => {
  let p = plan(["egg", "corn"]);
  assert.ok(!titles(p, "kid_lunchbox", SCHOOL).includes("Egg corn rice"));
  assert.ok(p.prep.some((x) => /cooked rice/.test(x.text)));
  assert.ok(!titles(p, "kid_lunchbox", SCHOOL).includes("Pasta"));
  p = plan(["egg", "corn"], { dates: ["2026-12-01"], days: { "2026-11-30": { meals: { family_dinner: { title: "Lemon rice" } } } } });
  assert.equal(p.days["2026-12-01"].kid_lunchbox.item.title, "Egg corn rice");
});

test("BKT-04 a dish one or two things short is kept and its items go on the shopping list", () => {
  const p = plan(["cheese"], { dates: ["2026-11-30"] });
  const e = p.days["2026-11-30"].kid_lunchbox;
  assert.equal(e.kind, "short");
  assert.ok(p.shopping.some((x) => x.for === e.item.title && x.date === "2026-11-30" && x.who === "kid"));
});

test("BKT-05 nothing on the list fits: a labelled suggestion with the reason, never a crash", () => {
  const p = plan([], { dates: ["2026-11-30"], items: starterBuckets().filter((i) => i.who !== "kid") });
  const e = p.days["2026-11-30"].kid_lunchbox;
  assert.ok(["suggestion", "gap"].includes(e.kind));
  assert.ok(e.reason);
  const fb = plan([], { dates: ["2026-11-30"], fallback: (slot) => ({ id: "x-" + slot, who: "kid", meal: "lunchbox", title: "Curd rice", needs: [], ready: [] }) });
  assert.equal(fb.days["2026-11-30"].kid_breakfast.kind, "suggestion");
});

test("BKT-06 the nut-free school skips PB&J and nut snacks and says why", () => {
  const p = plan(["bread", "peanut butter", "jam", "cheese", "almond", "orange"], { schoolNutFree: true });
  const all = SCHOOL.flatMap((d) => [p.days[d].kid_lunchbox, p.days[d].kid_snack]);
  assert.ok(!all.some((e) => /peanut|nuts/i.test(e.item?.title || "")));
  assert.ok(all.some((e) => (e.skipped || []).some((x) => /nut-free/.test(x.why))));
});

test("BKT-07 the baby's fruit goes round what's in the kitchen; raw apple is refused", () => {
  const p = plan(["banana", "pear"]);
  assert.deepEqual(titles(p, "baby_breakfast").slice(0, 4), ["Banana", "Pear", "Banana", "Pear"]);
  assert.ok(!itemSafety({ who: "baby", meal: "breakfast", title: "Apple slices", needs: ["apple"], ready: [] }).safe);
  assert.ok(itemSafety({ who: "baby", meal: "breakfast", title: "Apple", needs: ["apple"], ready: [], served: "steamed soft and mashed" }).safe);
  assert.ok(!itemSafety({ who: "baby", meal: "breakfast", title: "Honey toast", needs: ["bread", "honey"], ready: [] }).safe);
});

test("BKT-08 nuggets are a side on a few lunchbox days, never the lunch itself", () => {
  const p = plan(["idli/dosa batter", "flour tortilla", "cheese", "bread", "cucumber", "cream cheese", "chicken nuggets"]);
  const box = SCHOOL.map((d) => p.days[d].kid_lunchbox);
  assert.ok(!box.some((e) => e.item?.title === "Nuggets"));
  const sides = box.filter((e) => e.addon);
  assert.ok(sides.length >= 1 && sides.length <= 3);
  assert.match(mealFromEntry(sides[0]).title, /\+ Nuggets$/);
});

test("BKT-09 the rotation carries on from the weeks before", () => {
  const p = plan(["idli/dosa batter", "flour tortilla", "cheese"], { dates: ["2026-11-30"], days: { "2026-11-27": { meals: { kid_lunchbox: { title: "Idly", bucketId: "bk-kid-lunchbox-idly" } } } } });
  assert.equal(p.days["2026-11-30"].kid_lunchbox.item.title, "Quesadillas");
});

test("BKT-10 promote, hide and reorder", () => {
  const items = starterBuckets();
  const recs = recommendedFor(items, LIBRARY, "kid", "breakfast");
  assert.ok(recs.length > 0 && recs.every((r) => r.bucket === "recommended"));
  items.push(promoteBookIdea(recs[0], items));
  assert.equal(bucketOf(items, "kid", "breakfast")[0].recipeId, recs[0].recipeId);
  assert.ok(!recommendedFor(items, LIBRARY, "kid", "breakfast").some((r) => r.recipeId === recs[0].recipeId));
  items.push(promoteBookIdea(recs[1], items, "hidden"));
  assert.ok(!recommendedFor(items, LIBRARY, "kid", "breakfast", { limit: 200 }).some((r) => r.recipeId === recs[1].recipeId));
  const mac = items.find((i) => i.title === "Mac and cheese");
  while (reorder(items, mac.id, -1));
  assert.equal(bucketOf(items, "kid", "lunchbox")[0].title, "Mac and cheese");
  moveItem(items, mac.id, "recommended");
  assert.ok(!bucketOf(items, "kid", "lunchbox").includes(mac));
});

test("BKT-11 the form: problems, add-on only for the lunchbox, cleaned on load", () => {
  assert.equal(bucketItemProblems({ title: "", who: "kid", meal: "x" }).length, 2);
  const it = bucketItemFrom({ title: "Dosa", who: "adults", meal: "breakfast", needs: "idli/dosa batter, chutney", addon: true });
  assert.deepEqual(it.needs, ["idli/dosa batter", "chutney"]);
  assert.equal(it.addon, false);
  assert.deepEqual(cleanBuckets([it, { id: 3 }, { id: "a", title: "x", who: "cat", meal: "lunch" }]).map((i) => i.id), [it.id]);
  assert.ok(shortOf({ needs: ["jelly|jam"], ready: [] }, kitchenOf(["mixed fruit jam"])).missing.length === 0);
});

test("BKT-12 the buckets are saved and synced with the rest of the data", () => {
  const s = defaultState();
  assert.deepEqual(s.buckets, []);
  s.buckets = starterBuckets();
  const docs = encode(s);
  assert.ok(docs.meta.buckets);
  const other = defaultState();
  decodeInto(other, docs);
  assert.equal(other.buckets.length, s.buckets.length);
});
