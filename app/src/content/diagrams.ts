/**
 * Board diagrams (TeachMeBetter contract 1.9.0, lesson pack `diagrams`): the pictures a teacher draws on the board
 * while explaining, sent as specs, drawn here natively (components/board.tsx) next to the text they explain.
 * Studio checks them against Nikhil's material before they are sent (every number must be in the material a diagram
 * cites); this file only drops anything malformed, so a bad spec never breaks a lesson.
 */

export interface BoardItem {
  label: string;
  note: string;
}
interface Base {
  id: string;
  title: string;
  /** What to notice: the one line a teacher says while pointing at the board. */
  look: string;
  /** "theme", "angle:<paper id>" or "concept:<explain id>". */
  place: string;
  topicIds: string[];
  refs: string[];
  /** Filled in by the app: the titles of the material sections in refs. Empty means textbook knowledge. */
  from?: string[];
}
export type Diagram = Base &
  (
    | { type: 'flow' | 'cycle'; steps: BoardItem[] }
    | { type: 'cause'; causes: BoardItem[]; effect: BoardItem; effects: BoardItem[] }
    | { type: 'timeline'; events: (BoardItem & { when: string })[] }
    | { type: 'compare'; cols: string[]; rows: { k: string; v: string[] }[] }
    | { type: 'structure'; root: string; parts: (BoardItem & { id: string; parent: string })[] }
    | { type: 'bars'; unit: string; asOf: string; bars: { label: string; value: number }[] }
  );

const str = (x: unknown): x is string => typeof x === 'string';
const item = (x: unknown): x is BoardItem => !!x && typeof x === 'object' && str((x as BoardItem).label) && str((x as BoardItem).note);
const items = (x: unknown, min: number) => Array.isArray(x) && x.length >= min && x.every(item);

/** True when the spec can be drawn. */
export function drawable(d: unknown): d is Diagram {
  const x = d as Diagram;
  if (!x || typeof x !== 'object' || !str(x.id) || !str(x.title) || !str(x.place) || !Array.isArray(x.refs)) return false;
  switch (x.type) {
    case 'flow':
      return items(x.steps, 2);
    case 'cycle':
      return items(x.steps, 3);
    case 'cause':
      return items(x.causes, 1) && item(x.effect) && Array.isArray(x.effects) && x.effects.every(item);
    case 'timeline':
      return items(x.events, 2) && x.events.every((e) => str(e.when));
    case 'compare':
      return Array.isArray(x.cols) && x.cols.length >= 2 && Array.isArray(x.rows) && x.rows.length >= 1 && x.rows.every((r) => str(r.k) && Array.isArray(r.v) && r.v.length === x.cols.length);
    case 'structure':
      return str(x.root) && items(x.parts, 1) && x.parts.every((p) => str(p.id) && str(p.parent));
    case 'bars':
      return Array.isArray(x.bars) && x.bars.length >= 2 && x.bars.every((b) => str(b.label) && typeof b.value === 'number' && b.value >= 0) && x.refs.length > 0;
    default:
      return false; // a type from a newer Studio
  }
}

/** Structure parts in drawing order: each part right after its parent's earlier siblings (depth first). */
export function structureOrder(parts: { id: string; parent: string }[]): { id: string; depth: number }[] {
  const out: { id: string; depth: number }[] = [];
  const walk = (parent: string, depth: number) => {
    for (const p of parts) if (p.parent === parent) {
      out.push({ id: p.id, depth });
      if (depth < 6) walk(p.id, depth + 1);
    }
  };
  walk('', 0);
  return out;
}

/** How many elements the board draws one at a time. */
export function steps(d: Diagram): number {
  switch (d.type) {
    case 'flow':
    case 'cycle':
      return d.steps.length;
    case 'cause':
      return d.causes.length + 1 + d.effects.length;
    case 'timeline':
      return d.events.length;
    case 'compare':
      return d.rows.length;
    case 'structure':
      return structureOrder(d.parts).length;
    case 'bars':
      return d.bars.length;
  }
}

/** Diagrams in a pack, checked, with the titles of the material they were drawn from. */
export function fromPack(raw: unknown, builtFrom: { sourceId: string; section: string; title: string }[]): Diagram[] {
  if (!Array.isArray(raw)) return [];
  const titles = new Map(builtFrom.map((b) => [`${b.sourceId}:${b.section}`, b.title]));
  return raw.filter(drawable).map((d) => ({ ...d, from: [...new Set(d.refs.map((r) => titles.get(r)).filter(str))] }));
}

/** The diagrams placed at one spot of the lesson. */
export const diagramsAt = (ds: Diagram[] | undefined, place: string) => (ds ?? []).filter((d) => d.place === place);
