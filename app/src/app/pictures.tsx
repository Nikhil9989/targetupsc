/**
 * Picture cards: where maps, art drawings and your own photos become revision cards. Design choices:
 * - See it whole and labelled first, then add it: a picture is studied before it is tested.
 * - Three kinds, one list each; a row says how many are already in the deck (visible progress).
 * - Your own photo with your own covers (generation effect): choosing what to hide is already studying it.
 */
import { useState } from 'react';
import { Image, Pressable, TextInput, View, type GestureResponderEvent } from 'react-native';

import { addPages, type Page } from '@/ai/pages';
import { AddCards } from '@/components/add-cards';
import { ArtLegend, ArtPicture, PhotoCover, PhotoPicture } from '@/components/card-picture';
import { MapCanvas } from '@/components/map-canvas';
import { Button, LinkRow, Row, Screen, Section, T } from '@/components/ui';
import { ART, artById } from '@/content/art';
import { RIVER_FACTS, SETS } from '@/content/maps/places';
import { DECK_KEY, getDeck, type Card } from '@/core/deck';
import { INDIA, mapOf, place, placesOf, river, SET_ORDER, toXY, WORLD, type Topic } from '@/core/maps';
import { addPhoto, artCards, mapCards, removePhoto, type NewCard } from '@/core/pictures';
import { useKV } from '@/data/kv';
import { PICTURES_KEY, SENT_KEY, type Picture } from '@/data/pictures';
import { getCfg } from '@/data/sync';
import { fonts, radius, space, usePalette } from '@/theme/tokens';

type View_ = { k: 'art'; id: string } | { k: 'map'; set: Topic } | { k: 'new'; page: Page } | { k: 'photo'; id: string };
/** Heritage maps lead: this screen is mostly opened for art and culture. */
const MAPS: Topic[] = ['harappan', 'heritage', ...SET_ORDER.filter((s) => s !== 'harappan' && s !== 'heritage')];

export default function Pictures() {
  const p = usePalette();
  const [at, setAt] = useState<View_ | null>(null);
  const [deck] = useKV<Card[]>(DECK_KEY, getDeck());
  const [photos] = useKV<Record<string, Picture>>(PICTURES_KEY, {});
  const [err, setErr] = useState('');
  const have = new Set(deck.map((c) => c.id));
  const count = (cs: NewCard[]) => {
    const n = cs.filter((c) => have.has(c.id)).length;
    return n ? `${n} of ${cs.length} in your deck` : `${cs.length} cards`;
  };
  const home = () => setAt(null);
  const pick = async (from: 'camera' | 'library') => {
    setErr('');
    try {
      const [page] = await addPages(from, { width: 1000, max: 1 });
      if (page) setAt({ k: 'new', page });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'That picture could not be opened.');
    }
  };

  if (at?.k === 'art') {
    const a = artById(at.id)!;
    return (
      <Screen key={at.id} onBack={home} title="Picture cards">
        <T v="h1" style={{ marginTop: space.lg, marginBottom: space.md }}>
          {a.title}
        </T>
        <ArtPicture a={a} numbered />
        <View style={{ marginTop: space.lg }}>
          <ArtLegend a={a} />
        </View>
        <AddCards cards={artCards(a)} />
      </Screen>
    );
  }
  if (at?.k === 'map') return <MapSetView key={at.set} set={at.set} onBack={home} />;
  if (at?.k === 'new') return <NewPhoto page={at.page} onBack={home} />;
  if (at?.k === 'photo' && photos[at.id]) return <PhotoView pic={photos[at.id]} onBack={home} />;

  const mine = Object.values(photos).sort((a, b) => b.at - a.at);
  return (
    <Screen key="list" back="Back" title="Picture cards">
      <T v="h1" style={{ marginTop: space.lg }}>
        Picture cards
      </T>
      <T v="small">Look at one, add it, and it comes back in Revision with a part covered.</T>

      <Section title="Your pictures" hint="A page, a painting, a diagram. Cover what you want to recall.">
        <Row style={{ flexWrap: 'wrap' }}>
          <Button small label="Take a photo" onPress={() => pick('camera')} />
          <Button small kind="ghost" label="Choose a picture" onPress={() => pick('library')} />
        </Row>
        {err ? (
          <T v="small" color={p.amber} style={{ marginTop: 6 }}>
            {err}
          </T>
        ) : null}
        {mine.map((x) => (
          <LinkRow key={x.id} label={x.title} hint={x.boxes.length > 1 ? `${x.boxes.length} cards` : '1 card'} onPress={() => setAt({ k: 'photo', id: x.id })} />
        ))}
      </Section>

      <Section title="Art and culture" hint="Monuments and their parts">
        {ART.map((a) => (
          <LinkRow key={a.id} label={a.title} hint={count(artCards(a))} onPress={() => setAt({ k: 'art', id: a.id })} />
        ))}
      </Section>

      <Section title="Maps" hint="Find the place on a blank map">
        {MAPS.map((s) => (
          <LinkRow key={s} label={SETS[s].t} hint={count(mapCards(s))} onPress={() => setAt({ k: 'map', set: s })} />
        ))}
      </Section>

      <Section title="Diagrams" hint="Added where you study them">
        <T v="body">Open a unit’s concept tree, or any board drawing in a lesson, and tap Add to revision.</T>
        <LinkRow label="Open the Economy book" href="/book" />
      </Section>
    </Screen>
  );
}

function MapSetView({ set, onBack }: { set: Topic; onBack: () => void }) {
  const p = usePalette();
  const places = placesOf(set);
  const [on, setOn] = useState(places[0].id);
  const world = mapOf(set) === 'world';
  const proj = world ? WORLD.proj : INDIA.proj;
  const pl = place(on);
  return (
    <Screen onBack={onBack} title="Picture cards">
      <T v="h1" style={{ marginTop: space.lg }}>
        {SETS[set].t}
      </T>
      <T v="small">Tap a name to see where it is.</T>
      <MapCanvas proj={proj} world={world} showRivers={set !== 'rivers'} highlight={river(on) ? on : null} marks={pl ? [{ id: on, ...toXY(proj, pl.lat, pl.lon), tone: 'true' }] : []} zoom={null} onZoom={() => {}} />
      <T v="h3" style={{ marginTop: space.md }}>
        {pl?.name ?? river(on)?.name}
        {pl?.state ? `, ${pl.state}` : ''}
      </T>
      <T v="body">{pl?.f ?? RIVER_FACTS[river(on)?.name ?? '']}</T>
      <Row style={{ flexWrap: 'wrap', marginTop: space.md }} gap={6}>
        {places.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: x.id === on }} onPress={() => setOn(x.id)} style={{ borderRadius: radius.pill, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: x.id === on ? p.bandBg : p.soft }}>
            <T v="small" color={x.id === on ? '#fff' : p.ink}>
              {x.name}
            </T>
          </Pressable>
        ))}
      </Row>
      <AddCards cards={mapCards(set)} />
    </Screen>
  );
}

type Box = Picture['boxes'][number];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** A drag draws the cover; a plain tap puts a label-sized one there, which is what most pictures need. */
export function boxFrom(a: { x: number; y: number }, b: { x: number; y: number }): Box {
  const [x0, x1] = [clamp(Math.min(a.x, b.x)), clamp(Math.max(a.x, b.x))];
  const [y0, y1] = [clamp(Math.min(a.y, b.y)), clamp(Math.max(a.y, b.y))];
  if (x1 - x0 > 0.03 && y1 - y0 > 0.015) return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, name: '' };
  const w = 0.24;
  const h = 0.07;
  return { x: Math.min(1 - w, Math.max(0, a.x - w / 2)), y: Math.min(1 - h, Math.max(0, a.y - h / 2)), w, h, name: '' };
}

function NewPhoto({ page, onBack }: { page: Page; onBack: () => void }) {
  const p = usePalette();
  const [title, setTitle] = useState('');
  const [answer, setAnswer] = useState('');
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [drag, setDrag] = useState<{ a: { x: number; y: number }; b: { x: number; y: number } } | null>(null);
  const [err, setErr] = useState('');
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.sm, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: p.ink } as const;
  const at = (e: GestureResponderEvent) => ({ x: e.nativeEvent.locationX / size.w, y: e.nativeEvent.locationY / size.h });
  const need = !title.trim() ? 'Name the picture first' : !boxes.length && !answer.trim() ? 'Cover a part, or write the answer' : '';
  const n = Math.max(1, boxes.length);

  const keep = () => {
    try {
      addPhoto({ title: title.trim(), w: page.w, h: page.h, boxes }, page.data, answer.trim());
      onBack();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'The picture could not be saved.');
    }
  };

  return (
    <Screen onBack={onBack} title="New picture">
      <T v="h2" style={{ marginTop: space.lg }}>
        Cover what you want to recall
      </T>
      <T v="small">Tap a label to cover it, or drag a box over a bigger part.</T>
      <View
        testID="photo-editor"
        accessibilityLabel="Your picture. Tap or drag to cover a part."
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => setDrag({ a: at(e), b: at(e) })}
        onResponderMove={(e) => {
          const b = at(e);
          setDrag((d) => d && { ...d, b });
        }}
        onResponderRelease={(e) => {
          const b = at(e);
          if (drag) setBoxes((x) => [...x, boxFrom(drag.a, b)]);
          setDrag(null);
        }}
        onResponderTerminate={() => setDrag(null)}
        style={{ marginTop: space.md, width: '100%', aspectRatio: page.w / page.h, borderRadius: radius.md, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ width: '100%', height: '100%' }}>
          <Image source={{ uri: 'data:image/jpeg;base64,' + page.data }} style={{ width: '100%', height: '100%' }} />
        </View>
        {boxes.map((b, i) => (
          <PhotoCover key={i} b={b} asked label={String(i + 1)} />
        ))}
        {drag ? <PhotoCover b={{ ...boxFrom(drag.a, drag.b) }} open /> : null}
      </View>

      <T v="label" style={{ marginTop: space.lg }}>
        What is this a picture of?
      </T>
      <TextInput value={title} onChangeText={setTitle} maxLength={120} accessibilityLabel="Picture name" placeholder="Schools of miniature painting" placeholderTextColor={p.mute} style={[input, { marginTop: 4 }]} />
      {boxes.map((b, i) => (
        <Row key={i} style={{ marginTop: space.sm }}>
          <T v="h3" style={{ width: 22 }}>
            {i + 1}
          </T>
          <TextInput value={b.name} onChangeText={(t) => setBoxes((x) => x.map((y, k) => (k === i ? { ...y, name: t } : y)))} maxLength={300} accessibilityLabel={`Under cover ${i + 1}`} placeholder="What is under it (optional)" placeholderTextColor={p.mute} style={[input, { flex: 1, minWidth: 0 }]} />
          <Button small kind="quiet" label="Remove" accessibilityLabel={`Remove cover ${i + 1}`} onPress={() => setBoxes((x) => x.filter((_, k) => k !== i))} />
        </Row>
      ))}
      {!boxes.length ? (
        <>
          <T v="label" style={{ marginTop: space.md }}>
            Or keep it whole, and write the answer
          </T>
          <TextInput multiline value={answer} onChangeText={setAnswer} maxLength={1000} accessibilityLabel="Answer" placeholder="Kishangarh school, Bani Thani, 18th century" placeholderTextColor={p.mute} style={[input, { marginTop: 4, minHeight: 70, textAlignVertical: 'top' }]} />
        </>
      ) : null}
      {err ? (
        <T v="small" color={p.amber} style={{ marginTop: space.sm }}>
          {err}
        </T>
      ) : null}
      <Button style={{ marginTop: space.lg }} disabled={!!need} label={need || `Add ${n} card${n === 1 ? '' : 's'} to revision`} onPress={keep} />
    </Screen>
  );
}

function PhotoView({ pic, onBack }: { pic: Picture; onBack: () => void }) {
  const p = usePalette();
  const [sent] = useKV<Record<string, true>>(SENT_KEY, {});
  const [sure, setSure] = useState(false);
  return (
    <Screen onBack={onBack} title="Picture cards">
      <T v="h1" style={{ marginTop: space.lg, marginBottom: space.md }}>
        {pic.title}
      </T>
      <PhotoPicture id={pic.id} shown />
      {pic.boxes.map((b, i) => (b.name ? <T key={i} v="body" style={{ marginTop: 6 }}>{`${i + 1}. ${b.name}`}</T> : null))}
      <T v="note" color={sent[pic.id] ? undefined : p.amber} style={{ marginTop: space.md }}>
        {sent[pic.id] ? 'Saved in your cloud backup.' : getCfg() ? 'On this phone only until the next backup.' : 'On this phone only. Turn on cloud backup in Settings to keep a copy.'}
      </T>
      {/* Two taps: this cannot be undone. */}
      <Button
        small
        kind="quiet"
        style={{ alignSelf: 'flex-start', marginTop: space.md }}
        label={sure ? 'Yes, remove the picture and its cards' : 'Remove'}
        onPress={() => {
          if (!sure) return setSure(true);
          removePhoto(pic.id);
          onBack();
        }}
      />
    </Screen>
  );
}
