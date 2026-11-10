/**
 * Request a resized variant of a CDN image. Works for Unsplash/imgix-style `?w=` URLs today;
 * point this at the media CDN's resize API when the backend media library is connected.
 */
export function resizeImage(src: string, width: number): string {
  try {
    const url = new URL(src)
    if (!url.searchParams.has('w')) return src
    url.searchParams.set('w', String(width))
    return url.toString()
  } catch {
    return src
  }
}
