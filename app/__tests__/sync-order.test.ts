/**
 * Lists follow when things happened (lesson order, theme order, due date), never the order the phone received
 * them; a newer copy from Studio replaces the old one everywhere it was copied to (the deck too), and a sync
 * can't skip something Studio wrote while the last sync was answering.
 */
import { addCard, DECK_KEY, getDeck, type Card } from "@/core/deck";
import {
  applyPack,
  getPacks,
  keepCard,
  packsInOrder,
  pendingCards,
  sectionsForTopic,
  type Pack,
} from "@/content/packs";
import {
  getNotes,
  importStudioNote,
  materialCards,
  notesForTopic,
  notesIn,
  NOTES_KEY,
  reviewSet,
  type NewsNote,
  type StudioNewsNote,
} from "@/content/reading";
import { getLessonPacks } from "@/content/lesson-packs";
import { isNewer, setLink, syncStudio } from "@/content/studio";
import { liveArchive } from "@/content/news";
import { memoryBackend, save, setBackend } from "@/data/kv";
import { dayNo } from "@/core/time";

jest.mock("expo-sqlite/kv-store", () => ({ Storage: {} }));

const sampleNews =
  require("../../contracts/teachmebetter/sample-news.json") as {
    notes: StudioNewsNote[];
  };
const samplePack =
  require("../../contracts/teachmebetter/sample-pack.json") as Pack;
const sampleLesson = require("../../contracts/teachmebetter/sample-lesson.json");
const note = sampleNews.notes[0];

beforeEach(() => setBackend(memoryBackend()));

const card = (id: string) => getDeck().find((c) => c.id === id);
const review = (id: string) =>
  save(
    DECK_KEY,
    getDeck().map((c) => (c.id === id ? { ...c, reps: 2, seen: true } : c)),
  );

test("a note Studio maps again: cards take the new text, your rewrites stay, dropped cards leave unless reviewed", () => {
  const today = dayNo();
  const map = note.map!;
  expect(
    importStudioNote(
      {
        ...note,
        map: {
          ...map,
          cards: [
            map.cards[0],
            map.cards[1],
            { q: "Old third?", a: "old" },
            { q: "Old fourth?", a: "old" },
          ],
        },
      },
      today,
    ),
  ).toBe(true);
  const id = note.id;
  // You rewrite card 1 and review card 3; card 2 you never touch.
  save(
    DECK_KEY,
    getDeck().map((c) =>
      c.id === `${id}-c1` ? { ...c, q: "My own words?" } : c,
    ),
  );
  review(`${id}-c3`);
  // Studio maps it again: card 0 corrected, cards 2 and 3 dropped.
  expect(
    importStudioNote(
      {
        ...note,
        rev: note.rev + 1,
        map: {
          ...map,
          cards: [{ q: "Corrected question?", a: "corrected" }, map.cards[1]],
        },
      },
      today,
    ),
  ).toBe(true);
  expect(card(`${id}-c0`)!.q).toBe("Corrected question?");
  expect(card(`${id}-c1`)!.q).toBe("My own words?");
  expect(card(`${id}-c2`)).toBeUndefined();
  expect(card(`${id}-c3`)!.q).toBe("Old fourth?"); // reviewed: history kept
  expect(getNotes()[id].cardIds).not.toContain(`${id}-c2`);
  expect(getNotes()[id].cardIds).toContain(`${id}-c3`);
});

test("a pack Studio changed: kept cards follow its edits and new name, dropped ones leave unless reviewed", () => {
  const cards = samplePack.cards.slice(0, 3);
  const old: Pack = { ...samplePack, cards };
  save("tmb-packs", { [old.sourceId]: old });
  for (const c of pendingCards()) keepCard(c);
  review("tmb-" + cards[2].key);
  const next: Pack = {
    ...old,
    title: "Monsoon, renamed",
    rev: 2,
    cards: [{ ...cards[0], back: "Edited on the PC" }],
    removed: [cards[1].key, cards[2].key],
  };
  applyPack(old, next);
  expect(card("tmb-" + cards[0].key)!.a).toBe("Edited on the PC");
  expect(card("tmb-" + cards[0].key)!.sj).toBe("Lecture · Monsoon, renamed");
  expect(card("tmb-" + cards[1].key)).toBeUndefined();
  expect(card("tmb-" + cards[2].key)).toBeTruthy();
});

test("Studio lectures come in the order you studied them, not the order they synced", () => {
  const mk = (sourceId: string, key: string, title: string): Pack => ({
    ...samplePack,
    sourceId,
    title,
    cards: [{ ...samplePack.cards[0], key, front: title + "?" }],
  });
  // Synced newest first.
  save("tmb-packs", {
    "202612101400-late": mk("202612101400-late", "k3", "Late"),
    "202612090800-early": mk("202612090800-early", "k1", "Early"),
    "202612100900-mid": mk("202612100900-mid", "k2", "Mid"),
  });
  expect(packsInOrder().map((p) => p.title)).toEqual(["Early", "Mid", "Late"]);
  expect(pendingCards().map((c) => c.key)).toEqual(["k1", "k2", "k3"]);
  const topic = samplePack.sections[0].topics[0].id;
  expect(sectionsForTopic(topic).map((s) => s.pack.title)).toEqual([
    "Early",
    "Mid",
    "Late",
  ]);
  expect(Object.keys(getPacks())[0]).toBe("202612101400-late"); // storage untouched
});

const mkNote = (
  id: string,
  date: string,
  at: number,
  cardIds: string[] = [],
): NewsNote => ({
  id,
  date,
  title: id,
  src: "Studio",
  topics: ["GS1.GEO.04"],
  papers: ["GS1"],
  anchors: [],
  cardIds,
  savedAt: 10_000_000 - at,
  at,
  studio: 1,
  kind: "lecture",
});

test("the day’s cards go in watching order, and news lists break ties by when it happened", () => {
  const today = dayNo();
  // The phone got the second lesson first, so its cards sit earlier in the deck.
  for (const id of ["b1", "b2", "a1", "a2"])
    addCard({ id, q: id + "?", a: id }, today);
  const first = mkNote("ie-first", "2026-12-10", 1000, ["a1", "a2"]);
  const second = mkNote("ie-second", "2026-12-10", 2000, ["b1", "b2"]);
  save(NOTES_KEY, { [second.id]: second, [first.id]: first });
  expect(materialCards([second, first], today).map((c) => c.id)).toEqual([
    "a1",
    "a2",
    "b1",
    "b2",
  ]);
  expect(notesIn("day", "2026-12-10").map((n) => n.id)).toEqual([
    "ie-second",
    "ie-first",
  ]);
  expect(notesForTopic("GS1.GEO.04").map((n) => n.id)).toEqual([
    "ie-second",
    "ie-first",
  ]);
});

test("today’s news revision takes the longest waiting cards first", () => {
  const today = dayNo();
  const deck: Card[] = Array.from({ length: 45 }, (_, i) => ({
    id: "n" + i,
    q: "q" + i,
    a: "a",
    src: "news",
    iv: 1,
    reps: 1,
    lapses: 0,
    seen: true,
    due: i < 40 ? today : today - 5,
  }));
  save(DECK_KEY, deck);
  const set = reviewSet("day", undefined, today);
  expect(set).toHaveLength(40);
  expect(set.slice(0, 5).map((c) => c.id)).toEqual([
    "n40",
    "n41",
    "n42",
    "n43",
    "n44",
  ]);
});

test("a story fetched on two days is kept under the earlier day", () => {
  save("ca-live-2026-12-10", [{ id: "s1", date: "2026-12-10", h: "later" }]);
  save("ca-live-2026-12-09", [{ id: "s1", date: "2026-12-09", h: "first" }]);
  expect(liveArchive().map((s) => s.date)).toEqual(["2026-12-09"]);
});

test("sync asks from a little before where it got to, so a lesson written mid-sync is not skipped", async () => {
  setLink("http://10.0.0.5:4547/phone/#k=secret");
  const seen: string[] = [];
  let lessons: { anchorId: string; rev: number; updatedAt: string }[] = [];
  const fake = (async (url: string) => {
    const path = url.replace(/^https?:\/\/[^/]+\/phone\/api\/upsc\//, "");
    seen.push(path);
    const json = (j: unknown) =>
      ({ ok: true, status: 200, json: async () => j }) as Response;
    if (path.startsWith("manifest")) {
      const since = decodeURIComponent(path.split("since=")[1] ?? "");
      return json({
        contract: "1.2.0",
        packs: [
          {
            sourceId: samplePack.sourceId,
            rev: 1,
            updatedAt: "2026-12-10T10:00:00.000Z",
          },
        ],
        deleted: [],
        lessons: lessons.filter((l) => !since || l.updatedAt > since),
      });
    }
    if (path.startsWith("packs/")) return json(samplePack);
    if (path === "lessons/A01") return json(sampleLesson);
    return json({});
  }) as unknown as typeof fetch;
  await syncStudio(fake);
  // The lesson was stamped 09:58 but written after that sync listed lessons.
  lessons = [
    { anchorId: "A01", rev: 1, updatedAt: "2026-12-10T09:58:00.000Z" },
  ];
  await syncStudio(fake);
  expect(getLessonPacks().A01).toBeTruthy();
  // The pack listed again in the overlap is not fetched again: same rev.
  expect(seen.filter((p) => p.startsWith("packs/"))).toHaveLength(1);
});

test("a lower rev made later (Studio set up again) still comes in; the same rev does not", () => {
  expect(
    isNewer(
      { rev: 5, updatedAt: "2026-12-01T00:00:00Z" },
      { rev: 1, updatedAt: "2026-12-10T00:00:00Z" },
    ),
  ).toBe(true);
  expect(
    isNewer(
      { rev: 5, updatedAt: "2026-12-10T00:00:00Z" },
      { rev: 5, updatedAt: "2026-12-10T00:00:00Z" },
    ),
  ).toBe(false);
  expect(
    isNewer(
      { rev: 5, updatedAt: "2026-12-10T00:00:00Z" },
      { rev: 6, updatedAt: "2026-12-10T00:00:00Z" },
    ),
  ).toBe(true);
  expect(isNewer(undefined, { rev: 1 })).toBe(true);
});
