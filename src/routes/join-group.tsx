import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { getLocalSession } from '@/lib/supabase'
import { joinGroupByCode, PENDING_INVITE_KEY } from '@/lib/socialSupabase'
import { CodeForm } from '@/components/CodeForm'
import { PageHeader } from '@/components/layout/PageHeader'

export const Route = createFileRoute('/join-group')({
  validateSearch: (search: Record<string, unknown>): { code?: string } => ({
    code: search.code === undefined ? undefined : String(search.code),
  }),
  beforeLoad: async ({ search }) => {
    const session = await getLocalSession()
    if (!session) {
      if (search.code) sessionStorage.setItem(PENDING_INVITE_KEY, search.code)
      throw redirect({ to: '/auth' })
    }
  },
  component: JoinGroupPage,
})

function JoinGroupPage() {
  const navigate = useNavigate()
  const { code } = Route.useSearch()

  return (
    <div className="min-h-dvh bg-page flex flex-col">
      <PageHeader title="Gruba katıl" />
      <CodeForm
        label="Grubun kodu"
        note="Kodu grubun üyelerinden biri söyler, grup sayfasında Davet et düğmesinde yazar."
        initialCode={code}
        submitLabel="Gruba katıl"
        onSubmit={async (value) => {
          const group = await joinGroupByCode(value)
          navigate({ to: '/group/$groupId', params: { groupId: group.id }, replace: true })
        }}
      />
    </div>
  )
}
