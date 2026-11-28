// Runs before the build on Vercel (vercel.json buildCommand). The routing in vercel.json reads API_ORIGIN and
// ORIGIN_SHARED_SECRET at request time; without them the /api proxy cannot work, so a Production build fails
// early with a clear message. Prints names only, never values. Local and Preview builds are not blocked.
if (process.env.VERCEL_ENV === 'production') {
  const problems = []
  const origin = process.env.API_ORIGIN
  if (!origin) problems.push('API_ORIGIN is not set')
  else if (!/^https:\/\/[^/\s]+$/.test(origin)) problems.push('API_ORIGIN must be an https origin with no path or trailing slash')
  const secret = process.env.ORIGIN_SHARED_SECRET
  if (!secret) problems.push('ORIGIN_SHARED_SECRET is not set')
  else if (secret.length < 32) problems.push('ORIGIN_SHARED_SECRET must be at least 32 characters')
  if (problems.length > 0) {
    console.error(`Production build stopped: ${problems.join('; ')}. Set them in Vercel project settings (Production).`)
    process.exit(1)
  }
}
