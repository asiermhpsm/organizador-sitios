/** Returns any of the elements, or undefined if there are none. `random` gives a number from 0 up to 1. */
export function pickRandom<T>(items: T[], random: () => number = Math.random): T | undefined {
  return items[Math.floor(random() * items.length)]
}
