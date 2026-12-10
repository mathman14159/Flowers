export const settings = {
  // The to, from, and message URL parameters override these three defaults.
  message: 'A little sunshine for you.',
  recipient: '',
  sender: '',

  // Choose 1–12 blooms. The default seven use the full hand-arranged silhouette.
  sunflowerCount: 7,
  seed: 88127,
  colors: {
    background: '#050505',
    petalLight: '#FFE66D',
    petalGold: '#FFC300',
    petalAmber: '#E89B16',
    petalShadow: '#B87512',
    seedDark: '#4A2912',
    seedLight: '#95613A',
    greenDark: '#234D20',
    greenLeaf: '#568C3B',
    greenLight: '#8BBF56',
    paper: '#C2A780',
    ribbon: '#D9B66F',
  },

  // Multipliers. 1 is the original timing, density, or intensity.
  // Particle density and wind may be set to 0. Character density accepts 0.7–1.4.
  animationSpeed: 1,
  particleDensity: 1,
  windIntensity: 1,
  characterDensity: 1,

  interactions: true,
  openingAnimation: true,
};

const segmenter = typeof Intl.Segmenter === 'undefined' ? undefined :
  new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function graphemes(value: string) {
  return segmenter ? Array.from(segmenter.segment(value), ({ segment }) => segment) : Array.from(value);
}

function clean(value: string, limit: number) {
  const singleLine = value
    .replace(/\s+/gu, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, '')
    .trim();
  return graphemes(singleLine.slice(0, 4096)).slice(0, limit).join('');
}

export function dedication(search: string) {
  const query = new URLSearchParams(search);
  return {
    message: clean(query.get('message') ?? settings.message, 180),
    recipient: clean(query.get('to') ?? settings.recipient, 45),
    sender: clean(query.get('from') ?? settings.sender, 45),
  };
}
