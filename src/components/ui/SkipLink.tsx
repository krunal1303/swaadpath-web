/**
 * "Skip to main content": the first thing a keyboard or screen-reader user reaches, so they can bypass the navigation
 * (WCAG 2.4.1). Invisible until focused. The target is the page's `<main id="main-content" tabIndex={-1}>`.
 */
export const MAIN_CONTENT_ID = 'main-content'

export function SkipLink({ label }: { label: string }) {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      onClick={(event) => {
        // A hash link would be intercepted by the router; move focus ourselves.
        const target = document.getElementById(MAIN_CONTENT_ID)
        if (target) {
          event.preventDefault()
          target.focus()
          target.scrollIntoView({ block: 'start' })
        }
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-primary focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-white focus:shadow-float focus:outline-2 focus:outline-offset-2 focus:outline-primary-dark"
    >
      {label}
    </a>
  )
}
