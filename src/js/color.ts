/* ── Цвет ─────────────────────────────────────────────────── */

/** Компоненты sRGB 0–255 из #hex (3/4/6/8 знаков) или rgb()/rgba() (вычисленный стиль); иначе null */
function rgbOf(color: string): [number, number, number] | null {
  const s = color.trim();
  const hex = s.match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if (hex) {
    const h6 = hex.length <= 4 ? hex.slice(0, 3).split('').map((c) => c + c).join('') : hex.slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(h6.slice(i, i + 2), 16)) as [number, number, number];
  }
  const rgb = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}

/** Контрастный цвет текста для цветной подложки (#hex или rgb() из getComputedStyle): тёмный на светлом, белый на тёмном. Не разобрали — тёмный. */
export function readableTextColor(color: string): string {
  const rgb = rgbOf(color);
  if (!rgb) return '#1f2329';
  const [r, g, b] = rgb.map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.36 ? '#1f2329' : '#ffffff';
}
