/**
 * Picture cards: maps, art and culture drawings, diagrams and your own photos, in the same deck and on the same FSRS
 * schedule as every other card. This file makes the cards; components/card-picture.tsx draws them.
 */
import { artById, type ArtDrawing } from '@/content/art';
import { unitById, type Unit } from '@/content/books';
import type { Diagram } from '@/content/diagrams';
import { RIVER_FACTS, SETS } from '@/content/maps/places';
import { remove, save } from '@/data/kv';
import { dataKey, getPictures, PICTURES_KEY, savePictureData, type Picture } from '@/data/pictures';
import { deleteCloudPicture } from '@/data/sync';

import { addCard, deckPaperOfTopic, getDeck, removeCard, type Card, type Pic } from './deck';
import { mapOf, place, placesOf, river, type Topic } from './maps';

export type NewCard = Omit<Card, 'due'>;

/** The picture on a card. Map misses saved before picture cards existed carry only their id. */
export function picOf(c: Pick<Card, 'id' | 'pic'>): Pic | null {
  if (c.pic) return c.pic;
  const id = c.id.startsWith('map-') ? c.id.slice(4) : '';
  return id && (place(id) || river(id)) ? { k: 'map', id } : null;
}

/** A tree's answer is read in the picture itself, so the words are not repeated under it. */
export const answerInPicture = (c: Card) => c.pic?.k === 'tree' && !!unitById(c.pic.unit);

export const setOf = (id: string): Topic => place(id)?.set ?? 'rivers';

export function mapCard(id: string): NewCard {
  const pl = place(id);
  const rv = river(id);
  const name = pl?.name ?? rv?.name ?? id;
  const set = SETS[setOf(id)];
  return {
    id: 'map-' + id,
    q: `Map: where is ${name}?`,
    a: pl ? `${pl.state ? pl.state + '. ' : ''}${pl.f}` : `River ${name}. ${RIVER_FACTS[name] ?? 'Trace it on the India map.'}`,
    pic: { k: 'map', id },
    src: 'map',
    sj: 'Maps, ' + set.t,
    topics: set.topics,
    paper: deckPaperOfTopic(set.topics[0]),
  };
}
export const mapCards = (set: Topic) => placesOf(set).map((p) => mapCard(p.id));

export function artCards(a: ArtDrawing): NewCard[] {
  const base = { src: 'picture' as const, sj: 'Art and culture', topics: [a.topic], paper: deckPaperOfTopic(a.topic) };
  return [
    ...(a.whole ? [{ ...base, id: `art-${a.id}`, q: a.whole.q, a: a.whole.a, pic: { k: 'art' as const, id: a.id } }] : []),
    ...a.parts.map((p) => ({ ...base, id: `art-${a.id}-${p.id}`, q: `${a.title}: what is the marked part called?`, a: `${p.name}. ${p.note}`, pic: { k: 'art' as const, id: a.id, part: p.id } })),
  ];
}

/** One card per main branch of a unit's tree that has something under it: the branch is named, its points are covered. */
export function treeCards(u: Unit): NewCard[] {
  return (u.tree.kids ?? []).flatMap((b, i) => {
    const under = (b.kids ?? []).map((k) => '• ' + k.k + (k.a ? `: ${k.a}` : ''));
    const a = [b.a, ...under].filter(Boolean).join('\n');
    if (!a) return [];
    return [{ id: `book-${u.id}-t${i + 1}`, q: `${u.tree.k}: what comes under “${b.k}”?`, a, pic: { k: 'tree' as const, unit: u.id, branch: i }, src: 'picture' as const, sj: u.title, topics: u.syllabus, paper: deckPaperOfTopic(u.syllabus[0]), from: { source: u.title } }];
  });
}

export function boardCard(d: Diagram): NewCard {
  return { id: `board-${d.id}`, q: `Draw it from memory: ${d.title}`, a: d.look || 'Check your drawing against the board, one element at a time.', pic: { k: 'board', d }, src: 'picture', sj: 'On the board', topics: d.topicIds, paper: deckPaperOfTopic(d.topicIds?.[0]) };
}

export const photoCardId = (id: string, box?: number) => `photo-${id}${box == null ? '' : '-' + (box + 1)}`;

/** Save a photo and its cards: one per covered part, or one on the whole picture when nothing is covered. */
export function addPhoto(p: Omit<Picture, 'id' | 'at'>, data: string, answer: string, at = Date.now()): string {
  const id = at.toString(36) + Math.random().toString(36).slice(2, 6);
  savePictureData(id, data); // throws when there is no room, before any card points at it
  save(PICTURES_KEY, { ...getPictures(), [id]: { ...p, id, at } });
  const base = { src: 'picture' as const, sj: 'My picture', topics: p.topic ? [p.topic] : [], paper: deckPaperOfTopic(p.topic) };
  if (!p.boxes.length) addCard({ ...base, id: photoCardId(id), q: p.title, a: answer, pic: { k: 'photo', id } });
  p.boxes.forEach((b, i) => addCard({ ...base, id: photoCardId(id, i), q: `${p.title}: what is under the marked cover?`, a: b.name || 'Check the picture.', pic: { k: 'photo', id, box: i } }));
  return id;
}

/** Take a photo, its cards and its cloud copy away. */
export function removePhoto(id: string) {
  for (const c of getDeck()) if (c.pic?.k === 'photo' && c.pic.id === id) removeCard(c.id);
  const { [id]: _, ...rest } = getPictures();
  save(PICTURES_KEY, rest);
  remove(dataKey(id));
  deleteCloudPicture(id).catch(() => {});
}

/** What the picture shows, in words, for Claude, who only gets text. */
export function pictureWords(c: Card): string {
  const pic = picOf(c);
  if (!pic) return '';
  const say = (s: string) => `This is a picture card, and you cannot see the picture. ${s}`;
  switch (pic.k) {
    case 'map':
      return say(`It shows a blank outline map of ${mapOf(setOf(pic.id)) === 'india' ? 'India' : 'the world'} on which I must find the place.`);
    case 'art':
      return say(`It shows a line drawing: ${artById(pic.id)?.title ?? 'a monument'}${pic.part ? ', with one part marked' : ''}.`);
    case 'tree':
      return say(`It shows the concept tree of my unit “${unitById(pic.unit)?.title ?? ''}” with one branch covered.`);
    case 'board':
      return say(`It shows the first element of a ${pic.d.type} diagram, and I must draw the rest.`);
    case 'photo':
      return say('It is a photo I took. If the card’s words are not enough to go on, say so.');
  }
}
