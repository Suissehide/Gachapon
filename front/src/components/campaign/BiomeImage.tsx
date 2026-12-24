import { cn } from '../../libs/utils.ts'

/** Vues des décors de combat, par thème (`boardThemes.ts`). */
const VIEWS = import.meta.glob<string>('../../assets/images/biomes/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

/** Le décor où se bat un chapitre. Rien pour un thème sans image. */
export function BiomeImage({
  theme,
  locked = false,
  className,
}: {
  theme: string
  locked?: boolean
  className?: string
}) {
  const src = VIEWS[`../../assets/images/biomes/${theme}.webp`]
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
