export interface Box { x: number; y: number; w: number; h: number }

/** Finds the blue bars that open each meeting. Same colour range as the original extractor. */
export function findBlueBars(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Box[] {
  const mask = new Uint8Array(width * height)
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2]
    const max = Math.max(r, g, b), delta = max - Math.min(r, g, b)
    if (max < 30 || delta * 255 < 30 * max) continue
    let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
    if (hue < 0) hue += 6
    // OpenCV hue 80–140 is 160°–280°.
    if (hue * 60 >= 160 && hue * 60 <= 280) mask[i] = 1
  }

  const boxes: Box[] = []
  const stack: number[] = []
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] !== 1) continue
    let x0 = width, x1 = 0, y0 = height, y1 = 0
    mask[start] = 2
    stack.push(start)
    while (stack.length) {
      const i = stack.pop()!
      const x = i % width, y = (i - x) / width
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          const n = ny * width + nx
          if (mask[n] === 1) { mask[n] = 2; stack.push(n) }
        }
      }
    }
    const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
    if (box.w > 50 && box.h > 5) boxes.push(box)
  }
  return boxes
    .filter((b) => !boxes.some((o) => o !== b && o.x <= b.x && o.y <= b.y && o.x + o.w >= b.x + b.w && o.y + o.h >= b.y + b.h))
    .sort((a, b) => a.y - b.y)
}
