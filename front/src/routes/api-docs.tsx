import { createFileRoute } from '@tanstack/react-router'

import { ApiReference } from '../components/apiDocs/ApiReference.tsx'
import { LandingNavbar } from '../components/custom/LandingNavbar.tsx'
import { SeoHead } from '../components/shared/SeoHead.tsx'

export const Route = createFileRoute('/api-docs')({
  component: ApiDocsPage,
})

function ApiDocsPage() {
  return (
    <div className="min-h-screen bg-background">
      <SeoHead path="/api-docs" />
      <LandingNavbar />
      <div
        style={
          { '--scalar-custom-header-height': '64px' } as React.CSSProperties
        }
      >
        <ApiReference />
      </div>
    </div>
  )
}
