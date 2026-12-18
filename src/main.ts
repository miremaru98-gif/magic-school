import Phaser from 'phaser';
import { BASE_W, BASE_H, COLORS, FONT, FONT_SMALL, FONT_TITLE, deviceZoom } from './config';
import { GalleryScene } from './scenes/GalleryScene';
import { TitleScene } from './scenes/TitleScene';
import { PracticeMenuScene } from './scenes/PracticeMenuScene';
import { BattleScene } from './scenes/BattleScene';
import { TuningScene } from './scenes/TuningScene';

async function start() {
  // 도트 폰트가 로드된 뒤에 게임을 띄워야 첫 화면 글자가 기본 폰트로 그려지지 않는다.
  await Promise.all([
    document.fonts.load(`12px ${FONT}`, '별못'),
    document.fonts.load(`10px ${FONT_SMALL}`, '별못'),
    document.fonts.load(`15px ${FONT_TITLE}`, '별못'),
  ]).catch(() => undefined);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: BASE_W,
    height: BASE_H,
    backgroundColor: COLORS.night,
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.NONE, zoom: deviceZoom() },
    scene: location.search.includes('gallery') ? [GalleryScene] : [TitleScene, PracticeMenuScene, BattleScene, TuningScene],
  });

  window.addEventListener('resize', () => game.scale.setZoom(deviceZoom()));
}

start();
