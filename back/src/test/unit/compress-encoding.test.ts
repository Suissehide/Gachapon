import { pickEncoding } from '../../main/interfaces/http/fastify/plugins/compress.plugin'

describe('pickEncoding', () => {
  it('préfère brotli quand le navigateur le propose', () => {
    expect(pickEncoding('gzip, deflate, br, zstd')).toBe('br')
  })

  it('retombe sur gzip', () => {
    expect(pickEncoding('gzip, deflate')).toBe('gzip')
  })

  it('respecte un refus explicite', () => {
    expect(pickEncoding('br;q=0, gzip;q=0.5')).toBe('gzip')
    expect(pickEncoding('gzip;q=0.0')).toBeNull()
  })

  it('ne compresse pas sans en-tête reconnu', () => {
    expect(pickEncoding(undefined)).toBeNull()
    expect(pickEncoding('identity')).toBeNull()
  })
})
