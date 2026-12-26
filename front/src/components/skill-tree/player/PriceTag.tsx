import { useTranslation } from 'react-i18next'

/** Gemme de point de compétence — la même sur l'étiquette et dans la fiche. */
export function PointGem({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`h-[11px] w-[11px] shrink-0 ${className}`}
    >
      <path fill="currentColor" d="M12 2 21 9l-9 13L3 9z" />
      <path fill="#fff" opacity=".35" d="M12 2 7 9h10z" />
    </svg>
  )
}

/**
 * Étiquette de prix accrochée sous le nœud, à cheval sur la bordure : on lit
 * le coût du prochain niveau sans survoler. Violet (la couleur des points)
 * quand on peut payer, rouge quand il en manque, gris si verrouillé, « MAX »
 * une fois le nœud complet.
 */
export function PriceTag({
  cost,
  isMaxed,
  isLocked,
  canInvest,
}: {
  cost: number
  isMaxed: boolean
  isLocked: boolean
  canInvest: boolean
}) {
  const { t } = useTranslation('skills')
  const base =
    'pointer-events-none absolute -bottom-3 left-1/2 z-10 inline-flex h-[22px] -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full font-display text-[11px] font-extrabold leading-none tabular-nums'
  const ring = 'shadow-[0_0_0_2px_#fff,0_3px_8px_rgba(27,23,38,0.16)]'
  if (isMaxed) {
    return (
      <span
        className={`${base} ${ring} bg-linear-to-br from-[#fde68a] to-[#f59e0b] px-2.5 font-mono text-[9.5px] tracking-[0.1em] text-[#5b3a00]`}
      >
        {t('skills:node.max')}
      </span>
    )
  }
  const tone = isLocked
    ? `${ring} bg-[#eceae6] text-[#8b8494]`
    : canInvest
      ? `${ring} bg-[#8b5cf6] text-white`
      : 'bg-white text-red-600 shadow-[0_0_0_2px_#fff,inset_0_0_0_1.5px_#fca5a5,0_3px_8px_rgba(27,23,38,0.12)]'
  return (
    <span className={`${base} ${tone} pr-[9px] pl-1.5`}>
      <span className="sr-only">
        {t('skills:node.costLabel', { count: cost })}
      </span>
      <PointGem />
      <span aria-hidden="true">{cost}</span>
    </span>
  )
}
