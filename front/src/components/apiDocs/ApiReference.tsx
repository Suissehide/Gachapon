import '@scalar/api-reference-react/style.css'
import { ApiReferenceReact } from '@scalar/api-reference-react'

import { apiUrl } from '../../constants/config.constant'

/**
 * Scalar et sa feuille de style, à part de la route : une feuille importée
 * dans le fichier de route part avec le bundle principal, donc sur tout le site.
 */
export function ApiReference() {
  return (
    <ApiReferenceReact
      configuration={{
        url: `${apiUrl}/openapi.json`,
        darkMode: false,
      }}
    />
  )
}
