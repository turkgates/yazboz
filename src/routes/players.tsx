/**
 * Avatar bucket yoksa Supabase SQL Editor'da şunu çalıştırın:
 *
 * insert into storage.buckets (id, name, public)
 * values ('avatars', 'avatars', true)
 * on conflict (id) do nothing;
 */
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { supabase, deletePlayer, getSessionUser, getLocalSession } from '@/lib/supabase'
import { dispatchPlayersRefresh, PLAYERS_REFRESH_EVENT } from '@/lib/friendUtils'
import type { SavedPlayer } from '@/types'
import { ChevronRight, Pencil, Plus, UserPlus } from 'lucide-react'
import { HeaderAction, PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/Sheet'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayerFormModal } from '@/components/players/PlayerFormModal'

export const Route = createFileRoute('/players')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: PlayersPage,
})

type PlayerRow = Pick<SavedPlayer, 'id' | 'name' | 'avatar_url' | 'linked_user_id'>

function PlayersPage() {
  const [userId, setUserId] = useState('')
  const [localPlayers, setLocalPlayers] = useState<PlayerRow[]>([])
  const [loading, setLoading] = useState(true)
  const [showPlayerModal, setShowPlayerModal] = useState(false)
  const [editingPlayer, setEditingPlayer] = useState<SavedPlayer | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const loadPlayers = async () => {
    const { data: { user } } = await getSessionUser()
    if (!user) return
    setUserId(user.id)

    const { data: players } = await supabase
      .from('players')
      .select('id, name, avatar_url, linked_user_id')
      .eq('user_id', user.id)
      .order('name')

    const locals = (players ?? []).filter((p) => !p.linked_user_id)

    setLocalPlayers(locals)
    setLoading(false)
  }

  useEffect(() => {
    loadPlayers()
  }, [])

  useEffect(() => {
    const handler = () => loadPlayers()
    window.addEventListener(PLAYERS_REFRESH_EVENT, handler)
    return () => window.removeEventListener(PLAYERS_REFRESH_EVENT, handler)
  }, [])

  const handleDelete = async (playerId: string) => {
    setDeleting(true)
    setDeleteError('')
    const { error } = await deletePlayer(playerId)
    setDeleting(false)
    if (error) {
      console.error('Delete player error:', error)
      setDeleteError(navigator.onLine ? 'Silinemedi, tekrar dene' : 'Silmek için internet gerekiyor')
      return
    }
    setConfirmDeleteId(null)
    dispatchPlayersRefresh()
  }

  const openEdit = (player: PlayerRow) => {
    setEditingPlayer({
      id: player.id,
      user_id: userId,
      name: player.name,
      avatar_url: player.avatar_url,
      linked_user_id: player.linked_user_id,
      created_at: '',
    })
    setShowPlayerModal(true)
  }

  const openCreate = () => {
    setEditingPlayer(null)
    setShowPlayerModal(true)
  }

  const isEmpty = !loading && localPlayers.length === 0

  return (
    <div className="min-h-dvh bg-page flex flex-col pb-28">
      <PageHeader title="Kayıtlı oyuncular">
        <HeaderAction
          label="Oyuncu ekle"
          tone="accent"
          icon={<Plus size={22} />}
          onClick={openCreate}
        />
      </PageHeader>

      <div className="flex-1 px-4 pt-2 max-w-lg mx-auto w-full flex flex-col gap-6">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : isEmpty ? (
          <EmptyState title="Masanı kaydet" text="Uygulamayı kullanmayanları ekle, görünümlerini seç. Yeni oyunda tek dokunuşla masaya otururlar.">
            <button
              type="button"
              onClick={openCreate}
              className="h-14 rounded-2xl bg-accent active:bg-accent-hover text-white text-lg font-semibold"
            >
              Oyuncu ekle
            </button>
          </EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {localPlayers.map((player) => (
              <div key={player.id} className="relative">
                <Link
                  to="/player/$playerId"
                  params={{ playerId: player.id }}
                  className="bg-surface active:bg-raised rounded-3xl px-3 pt-5 pb-4 flex flex-col items-center gap-3"
                >
                  <PlayerAvatar name={player.name} avatarUrl={player.avatar_url} size={96} />
                  <span className="text-white text-lg font-medium truncate max-w-full">{player.name}</span>
                </Link>
                <button
                  type="button"
                  aria-label={`${player.name} düzenle`}
                  onClick={() => openEdit(player)}
                  className="absolute top-1 right-1 w-11 h-11 rounded-full text-soft flex items-center justify-center"
                >
                  <Pencil size={18} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={openCreate}
              className="rounded-3xl border-2 border-dashed border-line px-3 pt-5 pb-4 flex flex-col items-center gap-3 active:bg-surface"
            >
              <span className="w-24 h-24 rounded-full bg-surface text-soft flex items-center justify-center">
                <Plus size={34} />
              </span>
              <span className="text-soft text-lg font-medium">Yeni oyuncu</span>
            </button>
          </div>
        )}

        {!loading && (
          <Link to="/friends" className="bg-surface active:bg-raised rounded-3xl p-4 flex items-center gap-4">
            <UserPlus size={24} className="text-soft shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-white font-medium">Arkadaşlarım</span>
              <span className="block text-muted text-sm">Uygulamayı kullananlar</span>
            </span>
            <ChevronRight size={18} className="text-muted shrink-0" />
          </Link>
        )}
      </div>

      <AnimatePresence>
        {showPlayerModal && (
          <PlayerFormModal
            player={editingPlayer}
            onClose={() => { setShowPlayerModal(false); setEditingPlayer(null) }}
            onDelete={
              editingPlayer
                ? () => {
                    setShowPlayerModal(false)
                    setDeleteError('')
                    setConfirmDeleteId(editingPlayer.id)
                  }
                : undefined
            }
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmDeleteId && (
          <ConfirmDialog
            message={`${localPlayers.find((p) => p.id === confirmDeleteId)?.name ?? 'Oyuncu'} silinsin mi?`}
            detail="Oynadığı oyunlar silinmez."
            busy={deleting}
            error={deleteError}
            onCancel={() => setConfirmDeleteId(null)}
            onConfirm={() => void handleDelete(confirmDeleteId)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
