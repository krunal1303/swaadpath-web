import { useLocation } from 'react-router'
import { PageContainer, PageHeader } from '@/components/layout/PageContainer'

/** Temporary stand-in for screens scheduled in later milestones. */
export default function PlaceholderPage() {
  const { pathname } = useLocation()
  return (
    <PageContainer>
      <PageHeader title={pathname} subtitle="Coming in a later milestone." />
    </PageContainer>
  )
}
