import Phaser from 'phaser';

// 임시 도트: 문자 격자로 그린 뒤 텍스처로 만든다. 맛보기판에서 Aseprite 도트로 교체.

type Palette = Record<string, number>;

const MAPS: Record<string, { pal: Palette; rows: string[] }> = {
  slime: {
    pal: { g: 0x5fae4a, G: 0x3d7a33, l: 0x9fe07a, m: 0x2f5a2a, e: 0x10200a },
    rows: [
      '......gggg......',
      '....gglllggg....',
      '...glllggggmg...',
      '..glggggggggmg..',
      '.gggeggggeggggg.',
      '.gggeggggegggmg.',
      'gggggggggggggggg',
      'ggggggmmggggggGg',
      'gGggggggggggggGg',
      'gGGgggggggggGGGg',
      '.GGGGGGGGGGGGGG.',
      '..GGGGGGGGGGGG..',
    ],
  },
  lizard: {
    pal: { r: 0xd8582c, R: 0x9a3418, o: 0xffb040, e: 0x1a0a04, f: 0xffe070 },
    rows: [
      '............RRR.....',
      '...........RrrrR....',
      '..........RrerrrR...',
      '..........Rrrrrrrof.',
      '.RR......Rrrrrrr....',
      'RrrR....Rrrrrrr.....',
      '.RrrRRRRrrrrrrR.....',
      '..RrrrrrrrrrrrR.....',
      '...RroooooorrR......',
      '....RRrRRRrRR.......',
      '....R..R..R..R......',
      '...RR.RR.RR.RR......',
    ],
  },
  scarecrow: {
    pal: { h: 0x4a3a2a, y: 0xe0c060, k: 0x2a1a10, r: 0xa04040, b: 0x8a5a2b },
    rows: [
      '......hhhh......',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '..hhhhhhhhhhhh..',
      '......yyyy......',
      '.....ykyyky.....',
      '.....yyyyyy.....',
      '......ykky......',
      'bbbbbbrrrrbbbbbb',
      'y....rrrrrr....y',
      '.....rrrrrr.....',
      '.....rrrrrr.....',
      '......rrrr......',
      '.......bb.......',
      '.......bb.......',
      '.......bb.......',
      '.......bb.......',
      '......bbbb......',
    ],
  },
  fox: {
    pal: { o: 0xe8843c, w: 0xf4efe1, k: 0x1a0a04, f: 0xffd040 },
    rows: [
      '.o...o....',
      '.oo.oo....',
      '.ooooo....',
      'okoook...f',
      '.ooooo..ff',
      '..wooooooo',
      '..ooooooo.',
      '..o.o.o.o.',
    ],
  },
  butterfly: {
    pal: { b: 0x6fb8f0, B: 0x3a78c0, w: 0xe8f6ff, k: 0x1a1a2a },
    rows: [
      'BB......BB',
      'Bbb.kk.bbB',
      'Bbwb.kbwbB',
      '.Bbbkkbbb.',
      '..BbkkbB..',
      '.Bbb.kbbB.',
      '.BB..k.BB.',
      '..........',
    ],
  },
  mole: {
    pal: { m: 0x7a5a3a, g: 0x6cbf4a, p: 0xf0a0a0, k: 0x1a0a04 },
    rows: [
      '...gggg...',
      '..gggggg..',
      '.mmmmmmmm.',
      'mmkmmmmkmm',
      'mmmmppmmmm',
      'mmmmmmmmmm',
      '.mmmmmmmm.',
      '.p.p..p.p.',
    ],
  },
  arrow: {
    pal: { w: 0xffffff },
    rows: [
      '....w....',
      '...www...',
      '..wwwww..',
      '.wwwwwww.',
      'wwwwwwwww',
      '...www...',
      '...www...',
      '...www...',
      '...www...',
    ],
  },
  orb: {
    pal: { a: 0x8fd0ff, b: 0x3a78c0, w: 0xffffff },
    rows: ['.bbb.', 'bawab', 'baaab', 'baaab', '.bbb.'],
  },
  orbEmpty: {
    pal: { b: 0x2a3466 },
    rows: ['.bbb.', 'b...b', 'b...b', 'b...b', '.bbb.'],
  },
};

export function makeSprites(scene: Phaser.Scene) {
  for (const [key, { pal, rows }] of Object.entries(MAPS)) {
    if (scene.textures.exists(key)) continue;
    const w = Math.max(...rows.map((r) => r.length));
    const g = scene.make.graphics({}, false);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = pal[row[x]];
        if (c === undefined) continue;
        g.fillStyle(c);
        g.fillRect(x, y, 1, 1);
      }
    });
    g.generateTexture(key, w, rows.length);
    g.destroy();
  }
}
