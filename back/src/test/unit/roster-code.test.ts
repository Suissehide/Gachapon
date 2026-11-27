import { describe, expect, it } from '@jest/globals'

import { rosterCodeOf } from '../../main/domain/content/roster-code'

describe('rosterCodeOf', () => {
  it.each([
    ['staging/cards/humans/HUM-037.png', 'HUM-037'],
    ['https://cdn.example/x/cards/angels/ANG-001.webp', 'ANG-001'],
    ['cards/libre/mon-image.png', null],
    ['cards/humans/HUM-999.png', null],
    [null, null],
    ['', null],
  ])('rosterCodeOf(%s) = %s', (url, code) => {
    expect(rosterCodeOf(url)).toBe(code)
  })
})
