/**
 * Brand / editorial photography used by the UI itself (not recipe content).
 * Recipe and category images always come from the API.
 */
const unsplash = (id: string, width: number) => `https://images.unsplash.com/photo-${id}?w=${width}&q=75&auto=format&fit=crop`

export const imagery = {
  homeHero: unsplash('1546833999-b9f581a1996d', 1100),
  assistantPromo: unsplash('1596040033229-a9821ebd058d', 900),
  authHero: unsplash('1625398407796-82650a8c135f', 1400),
  cookingDone: unsplash('1528712306091-ed0763094c98', 900),
}
