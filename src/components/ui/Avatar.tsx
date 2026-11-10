import { cn } from '@/lib/cn'

const palette = ['bg-[#f3dccf] text-[#8a4426]', 'bg-[#dcebe1] text-[#2e6b4e]', 'bg-[#f5e6c8] text-[#86601a]', 'bg-[#e1e6f2] text-[#3b5684]', 'bg-[#efdde6] text-[#83405f]']

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')
}

export function Avatar({ name, src, className }: { name: string; src?: string; className?: string }) {
  const tone = palette[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % palette.length]
  if (src) return <img src={src} alt="" className={cn('size-10 rounded-full object-cover', className)} />
  return (
    <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold', tone, className)} aria-hidden="true">
      {initials(name)}
    </span>
  )
}
