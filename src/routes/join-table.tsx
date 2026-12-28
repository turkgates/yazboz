import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { getLocalSession } from '@/lib/supabase'
import { joinLiveTable, PENDING_TABLE_KEY } from '@/lib/liveTable'
import { CodeForm } from '@/components/CodeForm'
import { PageHeader } from '@/components/layout/PageHeader'

export const Route = createFileRoute('/join-table')({
  validateSearch: (search: Record<string, unknown>): { code?: string } => ({
    code: search.code === undefined ? undefined : String(search.code),
  }),
  beforeLoad: async ({ search }) => {
    const session = await getLocalSession()
    if (!session) {
      if (search.code) sessionStorage.setItem(PENDING_TABLE_KEY, search.code)
      throw redirect({ to: '/auth' })
    }
  },
  component: JoinTablePage,
})

function JoinTablePage() {
  const navigate = useNavigate()
  const { code } = Route.useSearch()

  return (
    <div className="min-h-dvh bg-page flex flex-col">
      <PageHeader title="Masaya katıl" />
      <CodeForm
        label="Masanın kodu"
        note="Skoru yazan kişiden kodu al, puanları kendi telefonundan canlı izle."
        initialCode={code}
        submitLabel="Masaya katıl"
        onSubmit={async (value) => {
          const { game_id: gameId, is_owner: isOwner } = await joinLiveTable(value)
          navigate({ to: isOwner ? '/game/$gameId' : '/live/$gameId', params: { gameId }, replace: true })
        }}
      />
    </div>
  )
}
