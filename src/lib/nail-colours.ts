/**
 * Colours taken from an animal's name. Pups are named after the colour painted
 * on their nails, so the same marker is used in the feed email and as the line
 * colour on the growth comparison chart. Kept free of server-only imports so
 * the chart (a client component) can use it.
 *
 * Whole words only: "Red" is red, "Fred" is not. More specific names first.
 * Glitter Green and Green are deliberately far apart so their lines can be told
 * apart on the same chart.
 */
const NAIL_COLOURS: { match: RegExp; emoji: string; css: string }[] = [
  { match: /\bglitter\s*green\b/i, emoji: '💚✨', css: '#0b6b3a' },
  { match: /\blight\s*blue\b/i, emoji: '🩵', css: '#5bb8ea' },
  { match: /\bblue\b/i, emoji: '💙', css: '#2f6fd6' },
  { match: /\bgreen\b/i, emoji: '💚', css: '#4cb944' },
  { match: /\bpink\b/i, emoji: '🩷', css: '#f06fa8' },
  { match: /\borange\b/i, emoji: '🧡', css: '#f57c00' },
  { match: /\bgr[ae]y\b/i, emoji: '🩶', css: '#757575' },
  { match: /\bred\b/i, emoji: '❤️', css: '#e02424' },
  { match: /\bgold(en)?\b/i, emoji: '💛', css: '#c9a000' },
  { match: /\byellow\b/i, emoji: '💛', css: '#f5c518' },
  { match: /\bsilver\b/i, emoji: '🩶', css: '#a9b1b8' },
  { match: /\bpurple\b/i, emoji: '💜', css: '#8e44ad' },
  { match: /\bwhite\b/i, emoji: '🤍', css: '#cfcfcf' },
  { match: /\bblack\b/i, emoji: '🖤', css: '#222222' },
  { match: /\bbrown\b/i, emoji: '🤎', css: '#8d6e63' },
];

export function nailColour(name: string): { emoji: string; css: string | null } {
  const c = NAIL_COLOURS.find((x) => x.match.test(name));
  return c ? { emoji: c.emoji, css: c.css } : { emoji: '🦇', css: null };
}

/** For animals whose name isn't a colour, or whose colour is already in use. */
const FALLBACK_COLOURS = [
  '#1f77b4',
  '#8c564b',
  '#9467bd',
  '#17becf',
  '#e377c2',
  '#7f7f7f',
  '#2ca02c',
  '#bcbd22',
];

function distance(a: string, b: string): number {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/**
 * One line colour per animal, keyed by id. Colour names win; everyone else gets
 * the fallback hue furthest from the colours already in use. If two animals
 * share a colour name, the one in care keeps it.
 */
export function seriesColours(
  animals: { id: string; name: string; status: string }[]
): Map<string, string> {
  const out = new Map<string, string>();
  const used: string[] = [];
  const inCareFirst = [
    ...animals.filter((a) => a.status === 'IN_CARE'),
    ...animals.filter((a) => a.status !== 'IN_CARE'),
  ];

  for (const a of inCareFirst) {
    const { css } = nailColour(a.name);
    if (css && !used.includes(css)) {
      out.set(a.id, css);
      used.push(css);
    }
  }

  let repeat = 0;
  for (const a of inCareFirst) {
    if (out.has(a.id)) continue;
    const free = FALLBACK_COLOURS.filter((c) => !used.includes(c));
    const gap = (c: string) => Math.min(Infinity, ...used.map((u) => distance(c, u)));
    const pick = free.length
      ? free.reduce((best, c) => (gap(c) > gap(best) ? c : best))
      : FALLBACK_COLOURS[repeat++ % FALLBACK_COLOURS.length];
    out.set(a.id, pick);
    used.push(pick);
  }
  return out;
}
