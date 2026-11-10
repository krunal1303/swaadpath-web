/** Simulates network latency so loading states are exercised during development. */
export function delay(ms?: number): Promise<void> {
  const duration = ms ?? 280 + Math.random() * 320
  return new Promise((resolve) => setTimeout(resolve, duration))
}
