import { createFileRoute, Link, useNavigate, redirect, useRouterState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { getSessionUser, getLocalSession } from '@/lib/supabase'
import { createGroup, fetchMyGroupSummaries, fetchUserProfile, type GroupSummary } from '@/lib/socialSupabase'
import { GroupRow } from '@/components/groups/GroupRow'
import { HeaderAction, PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { SaveButton } from '@/components/ui/SaveButton'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { ChevronRight, Hash, Plus } from 'lucide-react'

export const Route = createFileRoute('/groups')({
  validateSearch: (search: Record<string, unknown>): { create?: boolean } => ({
    create: search.create === true ? true : undefined,
  }),
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: GroupsPage,
})

function GroupsPage() {
  const navigate = useNavigate()
  const { create } = Route.useSearch()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [groups, setGroups] = useState<GroupSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(!!create)
  const [newGroupName, setNewGroupName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  const loadGroups = async () => {
    const { data: { user } } = await getSessionUser()
    if (!user) return
    setGroups(await fetchMyGroupSummaries(user.id))
    setLoading(false)
  }

  useEffect(() => {
    if (pathname === '/groups') {
      loadGroups()
    }
  }, [pathname])

  const handleCreate = async () => {
    if (!newGroupName.trim()) return
    setCreating(true)
    setError('')
    try {
      const { data: { user } } = await getSessionUser()
      if (!user) {
        navigate({ to: '/auth' })
        return
      }

      const { data: profile } = await fetchUserProfile(user.id)
      if (!profile?.username) {
        navigate({ to: '/onboarding' })
        return
      }

      const group = await createGroup(newGroupName.trim(), user.id)
      await loadGroups()
      setShowCreate(false)
      setNewGroupName('')
      navigate({ to: '/group/$groupId', params: { groupId: group.id } })
    } catch (err: unknown) {
      console.error('Grup kurulamadı:', err)
      const message = err instanceof Error ? err.message : 'Hata oluştu'
      setError(message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="min-h-dvh bg-page flex flex-col pb-28">
      <PageHeader title="Gruplarım">
        <HeaderAction
          label="Yeni grup"
          tone="accent"
          icon={<Plus size={22} />}
          onClick={() => setShowCreate(true)}
        />
      </PageHeader>

      <div className="flex-1 px-4 pt-2 max-w-lg mx-auto w-full flex flex-col gap-4">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : groups.length === 0 ? (
          <EmptyState title="Masanı grup yap" text="Birlikte oynadığınız oyunlar ve kazanma sıralaması tek yerde toplansın.">
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="h-14 rounded-2xl bg-accent active:bg-accent-hover text-white text-lg font-semibold"
            >
              Grup kur
            </button>
            <Link
              to="/join-group"
              className="h-14 rounded-2xl bg-raised text-white font-medium flex items-center justify-center"
            >
              Kodla katıl
            </Link>
          </EmptyState>
        ) : (
          <>
            <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
              {groups.map((group) => (
                <GroupRow key={group.id} group={group} />
              ))}
            </div>
            <Link to="/join-group" className="bg-surface active:bg-raised rounded-3xl p-4 flex items-center gap-4">
              <Hash size={24} className="text-soft shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block text-white font-medium">Kodla katıl</span>
                <span className="block text-muted text-sm">Arkadaşının grubuna gir</span>
              </span>
              <ChevronRight size={18} className="text-muted shrink-0" />
            </Link>
          </>
        )}
      </div>

      <AnimatePresence>
        {showCreate && (
          <Sheet
            title="Yeni grup"
            onClose={() => setShowCreate(false)}
            footer={
              <>
                {error && <p className="text-danger text-center mb-2">{error}</p>}
                <SaveButton
                  saving={creating}
                  missing={newGroupName.trim() ? null : 'Gruba ad ver'}
                  onClick={() => void handleCreate()}
                />
              </>
            }
          >
            <TextField
              label="Grubun adı"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleCreate()}
              placeholder="Cuma masası"
              maxLength={40}
              autoFocus
            />
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  )
}
