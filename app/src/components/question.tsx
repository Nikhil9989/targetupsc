import { Box, Row, T } from '@/components/ui';
import { NUMERALS } from '@/content/pyq';
import type { Question } from '@/content/quiz';
import { fonts, space } from '@/theme/tokens';

/** Stem, data table, numbered statements and the closing line of a Prelims question. */
export function QuestionBody({ q }: { q: Question }) {
  return (
    <>
      <T v="h3" style={{ marginTop: space.sm, lineHeight: 23 }}>
        {q.q}
      </T>
      {q.tbl ? (
        <Box tone="soft" style={{ marginTop: space.sm, padding: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            {q.tbl.h.map((h) => (
              <T key={h} v="label" style={{ flex: 1 }}>
                {h}
              </T>
            ))}
          </Row>
          {q.tbl.r.map((r) => (
            <Row key={String(r[0])} style={{ justifyContent: 'space-between' }}>
              {r.map((c, k) => (
                <T key={k} v="body" style={{ flex: 1 }}>
                  {c}
                </T>
              ))}
            </Row>
          ))}
        </Box>
      ) : null}
      {q.st?.map((s, k) => (
        <T key={k} v="body" style={{ marginTop: 6 }}>
          {q.roman ? NUMERALS[k] : k + 1}. {s}
        </T>
      ))}
      {q.tail ? (
        <T v="body" style={{ marginTop: space.sm, fontFamily: fonts.bodyBold }}>
          {q.tail}
        </T>
      ) : null}
    </>
  );
}
