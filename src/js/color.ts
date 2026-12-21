/* ── Цвет ─────────────────────────────────────────────────── */

/** Контрастный цвет текста для цветной подложки (#hex): тёмный на светлом, белый на тёмном. Не hex — тёмный. */
export function readableTextColor(color: string): string {
  const m = color.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return '#1f2329';
  let hex = m[1];
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.36 ? '#1f2329' : '#ffffff';
}
