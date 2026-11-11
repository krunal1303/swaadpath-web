import { Navigate, useParams } from 'react-router'

/** The contribution review screens moved into the admin area; the old addresses still work. */
export function ReviewDetailRedirect() {
  const { id } = useParams()
  return <Navigate to={`/admin/contributions/${id ?? ''}`} replace />
}
