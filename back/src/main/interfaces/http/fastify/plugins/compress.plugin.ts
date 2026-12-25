import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'
import type { FastifyPluginAsync } from 'fastify'
import fastifyPlugin from 'fastify-plugin'

const brotliAsync = promisify(brotliCompress)
const gzipAsync = promisify(gzip)

/** En dessous, l'en-tête et le calcul coûtent plus que les octets gagnés. */
const MIN_BYTES = 1024

// Réglages de réponse dynamique : proches du poids maximal pour une fraction
// du temps de calcul.
const BROTLI_QUALITY = 4
const GZIP_LEVEL = 6

type Encoding = 'br' | 'gzip'

/** Compression à utiliser pour un en-tête `Accept-Encoding`, ou `null`. */
const pickEncoding = (header: string | undefined): Encoding | null => {
  const accepted = new Set(
    (header ?? '')
      .toLowerCase()
      .split(',')
      .map((part) => part.trim().split(/\s*;\s*/))
      .filter(([, q]) => !(q && /^q=0(\.0*)?$/.test(q)))
      .map(([name]) => name),
  )
  if (accepted.has('br')) {
    return 'br'
  }
  return accepted.has('gzip') ? 'gzip' : null
}

const compress = (payload: string, encoding: Encoding): Promise<Buffer> =>
  encoding === 'br'
    ? brotliAsync(payload, {
        params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY },
      })
    : gzipAsync(payload, { level: GZIP_LEVEL })

/**
 * Compresse les réponses texte (JSON surtout) : une collection complète pèse
 * plusieurs centaines de Ko, dix fois moins une fois compressée. Les flux et
 * les binaires passent tels quels. Le calcul se fait hors du fil principal.
 */
const compressPlugin: FastifyPluginAsync = fastifyPlugin((fastify) => {
  fastify.addHook('onSend', async (request, reply, payload) => {
    if (
      typeof payload !== 'string' ||
      Buffer.byteLength(payload) < MIN_BYTES ||
      reply.hasHeader('content-encoding')
    ) {
      return payload
    }
    const vary = reply.getHeader('vary')
    reply.header('vary', vary ? `${vary}, Accept-Encoding` : 'Accept-Encoding')
    const encoding = pickEncoding(request.headers['accept-encoding'])
    if (!encoding) {
      return payload
    }
    const compressed = await compress(payload, encoding)
    reply.header('content-encoding', encoding)
    reply.removeHeader('content-length')
    return compressed
  })
  return Promise.resolve()
})

export { compressPlugin, pickEncoding }
