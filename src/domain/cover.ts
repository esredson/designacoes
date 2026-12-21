/**
 * Gives each place a different person at the lowest total cost (the Hungarian method).
 * A place left open costs `open`; Infinity marks a person who cannot take it. Returns the
 * person for each place, or -1. Equal solutions are chosen between at random.
 */
export function cheapestCover(costs: number[][], open: number, random: () => number): Int16Array {
  const n = costs.length, people = costs[0]?.length ?? 0, m = people + n
  const never = open * (n + 1) * 10
  // Each place also has "nobody" columns, so a full solution always exists.
  const table = costs.map((row) => [...row.map((c) => (c === Infinity ? never : c + random() * 1e-3)), ...Array<number>(n).fill(open)])
  const u = new Float64Array(n + 1), v = new Float64Array(m + 1)
  const placeOf = new Int32Array(m + 1), way = new Int32Array(m + 1)
  for (let i = 1; i <= n; i++) {
    placeOf[0] = i
    let j0 = 0
    const slack = new Float64Array(m + 1).fill(Infinity)
    const used = new Uint8Array(m + 1)
    do {
      used[j0] = 1
      const i0 = placeOf[j0]
      let delta = Infinity, j1 = 0
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue
        const reduced = table[i0 - 1][j - 1] - u[i0] - v[j]
        if (reduced < slack[j]) { slack[j] = reduced; way[j] = j0 }
        if (slack[j] < delta) { delta = slack[j]; j1 = j }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[placeOf[j]] += delta; v[j] -= delta } else slack[j] -= delta
      }
      j0 = j1
    } while (placeOf[j0] !== 0)
    do { const j1 = way[j0]; placeOf[j0] = placeOf[j1]; j0 = j1 } while (j0)
  }
  const result = new Int16Array(n).fill(-1)
  for (let j = 1; j <= people; j++) if (placeOf[j]) result[placeOf[j] - 1] = j - 1
  return result
}
