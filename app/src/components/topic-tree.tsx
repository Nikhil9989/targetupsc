/**
 * A topic's master tree: every source on the topic folded into one outline. Main concepts open one at a time
 * (chunking, progressive disclosure); each point carries small source tags, and a point two or more sources teach is
 * marked, because what every source repeats is what matters most (salience). Disagreements between sources sit on
 * top in amber, to be settled before they reach an answer (a flagged conflict gets attention, not a silent pick).
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Box, Button, Row, T } from '@/components/ui';
import { getNotes, watchUrl } from '@/content/reading';
import { childrenOf, KIND_LABEL, sharedPoints, pointCount, type MasterNode, type TopicTree, type TreeSource } from '@/content/topic-trees';
import { fonts, radius, space, usePalette, type Palette } from '@/theme/tokens';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const kindColor = (p: Palette, k: TreeSource['kind']) => ({ lecture: p.band, video: p.stat, document: p.psir, ncert: p.done, article: p.amber, lesson: p.gs })[k];

/** Open a source where it teaches this: a lecture or video at the minute, an article in the reader, a lesson in Learn. */
export function openSource(s: TreeSource, t?: number) {
  const note = s.noteId ? getNotes()[s.noteId] : undefined;
  if (s.kind === 'lesson' && s.anchorId) return router.push({ pathname: '/learn', params: { anchor: s.anchorId } });
  if (s.kind === 'article' && s.url) return router.push({ pathname: '/reader', params: { url: s.url, title: s.title } });
  if ((s.kind === 'video' || s.kind === 'lecture') && s.url && t !== undefined && t > 0) return Linking.openURL(watchUrl(s.url, t));
  if (note) return router.push({ pathname: '/note/[id]', params: { id: note.id } });
  if (s.url) return router.push({ pathname: '/reader', params: { url: s.url, title: s.title } });
}

function Tag({ s, src, t, page }: { s: string; src?: TreeSource; t?: number; page?: number }) {
  const p = usePalette();
  const c = src ? kindColor(p, src.kind) : p.mute;
  const where = t !== undefined && t > 0 ? ` ${clock(t)}` : page ? ` p.${page}` : '';
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${src?.title ?? s}${where}`} hitSlop={4} onPress={() => src && openSource(src, t)}>
      <T v="label" color={c} style={{ borderWidth: 1, borderColor: c, borderRadius: radius.pill, paddingHorizontal: 6, marginLeft: 4, fontSize: 11.5, lineHeight: 16 }}>
        {s}
        {where}
      </T>
    </Pressable>
  );
}

export function TopicTreeView({ tree }: { tree: TopicTree }) {
  const p = usePalette();
  const src = new Map(tree.sources.map((s) => [s.s, s]));
  const kids = childrenOf(tree);
  const mains = kids.get('') ?? [];
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const all = tree.nodes.filter((n) => (kids.get(n.id)?.length ?? 0) > 0 || n.pts.length).map((n) => n.id);
  const allOpen = all.length > 0 && all.every((id) => open[id]);
  const conflictsOf = new Map<string, typeof tree.conflicts>();
  for (const c of tree.conflicts) conflictsOf.set(c.node, [...(conflictsOf.get(c.node) ?? []), c]);
  const shared = sharedPoints(tree);

  const node = (n: MasterNode, depth: number) => {
    const sub = kids.get(n.id) ?? [];
    const more = sub.length > 0 || n.pts.length > 0;
    const isOpen = !!open[n.id];
    const cs = conflictsOf.get(n.id) ?? [];
    return (
      <View key={n.id} style={{ marginLeft: depth ? space.md : 0, borderLeftWidth: depth ? 2 : 0, borderLeftColor: p.line, paddingLeft: depth ? space.sm : 0, marginTop: space.xs }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => more && setOpen({ ...open, [n.id]: !isOpen })} style={{ paddingVertical: 6 }}>
          <Row gap={6} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <T v={depth ? 'body' : 'h3'} style={{ fontFamily: fonts.bodyBold, flexShrink: 1 }}>
              {more ? (isOpen ? '▾ ' : '▸ ') : '• '}
              {n.label}
            </T>
            {n.brief ? (
              <T v="label" color={p.amber}>
                passing mention
              </T>
            ) : null}
            {cs.length ? (
              <T v="label" color={p.amber}>
                ⚠ sources disagree
              </T>
            ) : null}
            {n.from.map((f, i) => (
              <Tag key={i} s={f.s} src={src.get(f.s)} t={f.t} page={f.page} />
            ))}
          </Row>
          {n.gloss ? <T v="note">{n.gloss}</T> : null}
        </Pressable>
        {isOpen ? (
          <View style={{ marginLeft: space.md }}>
            {cs.map((c, i) => (
              <Box key={i} tone="amber" style={{ marginVertical: space.xs }}>
                <T v="label" color={p.amber}>
                  Sources disagree: {c.about}
                </T>
                {c.claims.map((x, j) => (
                  <Row key={j} gap={2} style={{ flexWrap: 'wrap', alignItems: 'center', marginTop: 2 }}>
                    <T v="body" style={{ flexShrink: 1 }}>
                      {x.text}
                    </T>
                    {x.from.map((s) => (
                      <Tag key={s} s={s} src={src.get(s)} />
                    ))}
                  </Row>
                ))}
              </Box>
            ))}
            {n.pts.map((pt, i) => (
              <Row key={i} gap={2} style={{ flexWrap: 'wrap', alignItems: 'center', paddingVertical: 2 }}>
                <T v="read" style={{ flexShrink: 1 }}>
                  {pt.from.length > 1 ? '✓✓ ' : '· '}
                  {pt.text}
                </T>
                {pt.from.map((s) => (
                  <Tag key={s} s={s} src={src.get(s)} />
                ))}
              </Row>
            ))}
            {sub.map((k) => node(k, depth + 1))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View>
      <T v="small">
        {tree.sources.length} source{tree.sources.length === 1 ? '' : 's'} in one tree, {pointCount(tree)} points
        {shared ? `, ${shared} taught by more than one (✓✓)` : ''}.
      </T>
      <View style={{ marginTop: space.sm }}>
        {tree.sources.map((s) => (
          <Pressable key={s.s} accessibilityRole="link" onPress={() => openSource(s)} style={{ paddingVertical: 3 }}>
            <Row gap={6} style={{ alignItems: 'center' }}>
              <T v="label" color={kindColor(p, s.kind)} style={{ width: 22 }}>
                {s.s}
              </T>
              <T v="label" color={kindColor(p, s.kind)} style={{ width: 58 }}>
                {KIND_LABEL[s.kind]}
              </T>
              <T v="small" numberOfLines={1} style={{ flex: 1 }}>
                {s.title}
              </T>
            </Row>
          </Pressable>
        ))}
      </View>
      {tree.conflicts.length ? (
        <Box tone="amber" style={{ marginTop: space.md }}>
          <T v="label" color={p.amber}>
            Your sources disagree on {tree.conflicts.length} thing{tree.conflicts.length === 1 ? '' : 's'}
          </T>
          <T v="small">Check the marked branches against a standard book before you use them in an answer.</T>
        </Box>
      ) : null}
      <Row style={{ marginTop: space.md, marginBottom: space.xs }}>
        <Button small kind="quiet" label={allOpen ? 'Close all' : 'Open all'} onPress={() => setOpen(allOpen ? {} : Object.fromEntries(all.map((id) => [id, true])))} />
      </Row>
      {mains.length ? mains.map((n) => node(n, 0)) : <T v="small">Empty: its sources were removed in Studio.</T>}
      {tree.unplaced ? (
        <T v="note" style={{ marginTop: space.sm }}>
          {tree.unplaced} part{tree.unplaced === 1 ? '' : 's'} could not be merged and stand as their sources gave them.
        </T>
      ) : null}
    </View>
  );
}
