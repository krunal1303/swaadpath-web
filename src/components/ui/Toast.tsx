import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import { ToastContext } from './toastContext'

interface ToastItem {
  id: number
  message: string
  tone: 'success' | 'info'
}


export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const counter = useRef(0)

  const show = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = ++counter.current
    setItems((current) => [...current.slice(-2), { id, message, tone }])
    window.setTimeout(() => setItems((current) => current.filter((t) => t.id !== id)), 2600)
  }, [])

  const value = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-8"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={cn('flex animate-rise items-center gap-2.5 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-float')}
          >
            {item.tone === 'success' ? <CheckCircle2 className="size-4 text-[#8fd1af]" /> : <Info className="size-4 text-[#f0c2a8]" />}
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

