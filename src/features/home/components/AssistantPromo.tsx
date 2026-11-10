import { ArrowRight, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ButtonLink } from '@/components/ui'
import { imagery } from '@/config/imagery'

export function AssistantPromo() {
  const { t } = useTranslation()
  return (
    <section className="relative overflow-hidden rounded-[1.75rem] bg-[#2B211C] text-white">
      <img src={imagery.assistantPromo} alt="" loading="lazy" className="absolute inset-y-0 right-0 h-full w-[55%] object-cover opacity-90 md:w-1/2" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,#2B211C_42%,rgb(43_33_28/0.55)_70%,rgb(43_33_28/0.1)_100%)]" aria-hidden="true" />
      <div className="relative max-w-[17rem] p-6 md:max-w-md md:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-[#F3C7AF]">
          <Sparkles className="size-3.5" />
          SwaadPath AI
        </span>
        <h2 className="mt-3 text-[1.375rem] leading-tight font-extrabold text-white md:text-[1.75rem]">{t('home.assistantTitle')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/75 md:text-[0.9375rem]">{t('home.assistantBody')}</p>
        <ButtonLink to="/ai" variant="inverse" size="sm" className="mt-5" trailingIcon={<ArrowRight className="size-4" />}>
          {t('home.assistantCta')}
        </ButtonLink>
      </div>
    </section>
  )
}
