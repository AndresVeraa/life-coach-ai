import { FONT_SCALES, isFontScaleLevel, scaleTypography } from '../fontScale';
import { typography } from '../tokens';

describe('scaleTypography', () => {
  it('Normal deja la escala igual', () => {
    const t = scaleTypography(typography, FONT_SCALES.normal);
    expect(t.body.fontSize).toBe(15);
    expect(t.body.lineHeight).toBe(22);
    expect(t.h1.fontWeight).toBe('700');
  });

  it('Grande (1.15) y Muy grande (1.3) escalan tamaño e interlineado redondeados', () => {
    const g = scaleTypography(typography, FONT_SCALES.grande);
    expect(g.body.fontSize).toBe(17); // 15 × 1.15 = 17.25
    expect(g.body.lineHeight).toBe(25); // 22 × 1.15 = 25.3
    const mg = scaleTypography(typography, FONT_SCALES.muy_grande);
    expect(mg.label.fontSize).toBe(16); // 12 × 1.3 = 15.6
    expect(mg.h2.fontSize).toBe(29); // 22 × 1.3 = 28.6
  });

  it('no toca peso, tracking ni transformación', () => {
    const mg = scaleTypography(typography, 1.3);
    expect(mg.overline.letterSpacing).toBe(typography.overline.letterSpacing);
    expect(mg.overline.textTransform).toBe('uppercase');
  });

  it('un factor inválido cae a 1', () => {
    expect(scaleTypography(typography, NaN).body.fontSize).toBe(15);
    expect(scaleTypography(typography, 0).body.fontSize).toBe(15);
  });

  it('valida los niveles guardados', () => {
    expect(isFontScaleLevel('grande')).toBe(true);
    expect(isFontScaleLevel('enorme')).toBe(false);
    expect(isFontScaleLevel(null)).toBe(false);
  });
});

describe('scaleFontStyles', () => {
  const { scaleFontStyles, fs } = require('../fontScale');
  it('escala solo fontSize y lineHeight, y con 1 devuelve lo mismo', () => {
    const base = { title: { fontSize: 20, lineHeight: 26, fontWeight: '700' }, box: { padding: 8 } };
    expect(scaleFontStyles(base, 1)).toBe(base);
    expect(scaleFontStyles(base, 1.3)).toEqual({ title: { fontSize: 26, lineHeight: 34, fontWeight: '700' }, box: { padding: 8 } });
    expect(fs(13, 1.15)).toBe(15);
    expect(fs(13, NaN)).toBe(13);
  });
});
