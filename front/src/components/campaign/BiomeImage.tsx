import { cn } from '../../libs/utils.ts'

/** Vues des décors de combat, par thème (`boardThemes.ts`). */
const VIEWS = import.meta.glob<string>('../../assets/images/biomes/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

/**
 * Le décor où se bat un chapitre. `thumb` : la vignette, cadrée sur le
 * monument du décor. Rien pour un thème sans image.
 */
export function BiomeImage({
  theme,
  thumb = false,
  locked = false,
  className,
}: {
  theme: string
  thumb?: boolean
  locked?: boolean
  className?: string
}) {
  const src =
    VIEWS[`../../assets/images/biomes/${theme}${thumb ? '-thumb' : ''}.webp`]
  if (!src) {
    return null
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn(
        'h-full w-full object-cover',
        locked && 'grayscale',
        className,
      )}
    />
  )
}
