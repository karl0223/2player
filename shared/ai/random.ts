export const pickOne = <T>(random: () => number, items: readonly T[]): T => items[Math.floor(random() * items.length)];

export function shuffled<T>(random: () => number, items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick the item with the highest score; ties broken randomly. */
export function argmax<T>(random: () => number, items: readonly T[], score: (t: T) => number): T | null {
  let best: T[] = [];
  let bestScore = -Infinity;
  for (const it of items) {
    const s = score(it);
    if (s > bestScore + 1e-9) {
      bestScore = s;
      best = [it];
    } else if (Math.abs(s - bestScore) <= 1e-9) best.push(it);
  }
  return best.length ? pickOne(random, best) : null;
}

/** Softmax-ish noisy choice: higher `noise` = more random. */
export function noisyBest<T>(random: () => number, items: readonly T[], score: (t: T) => number, noise: number): T | null {
  return argmax(random, items, (t) => score(t) + (noise ? (random() - 0.5) * noise : 0));
}
