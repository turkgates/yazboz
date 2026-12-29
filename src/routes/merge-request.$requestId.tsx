import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { getSessionUser, getLocalSession } from '@/lib/supabase'
import {
  fetchFinishedGamesOf,
  fetchMergeRequest,
  fetchUserProfile,
  getSupabaseErrorMessage,
  respondPlayerMerge,
} from '@/lib/socialSupabase'
import { dispatchPlayersRefresh } from '@/lib/friendUtils'
import { filterGamesWithPlayer } from '@/lib/statsUtils'
import { PageHeader } from '@/components/layout/PageHeader'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { PlayerStats } from '@/components/PlayerStats'
import type { Game, MergeRequest, Profile, Round } from '@/types'

export const Route = createFileRoute('/merge-request/$requestId')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: MergeRequestPage,
})

function MergeRequestPage() {
  const { requestId } = Route.useParams()
  const navigate = useNavigate()

  const [request, setRequest] = useState<MergeRequest | null>(null)
  const [requester, setRequester] = useState<Profile | null>(null)
  const [myName, setMyName] = useState('')
  const [games, setGames] = useState<Game[]>([])
  const [roundsByGame, setRoundsByGame] = useState<Record<string, Round[]>>({})
  const [loading, setLoading] = useState(true)
  const [responding, setResponding] = useState(false)
  const [error, setError] = useState('')
  const [mergedGames, setMergedGames] = useState<number | null>(null)

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await getSessionUser()
      if (!user) return

      try {
        const { data: row } = await fetchMergeRequest(requestId)
        if (!row || row.target_id !== user.id || row.status !== 'pending') return

        const [requesterRes, meRes, owned] = await Promise.all([
          fetchUserProfile(row.requester_id),
          fetchUserProfile(user.id),
          fetchFinishedGamesOf(row.requester_id),
        ])
        setRequest(row)
        setRequester(requesterRes.data)
        setMyName(meRes.data?.display_name ?? '')
        setGames(owned.games)
        setRoundsByGame(owned.roundsByGame)
      } catch (err: unknown) {
        console.error('Birleştirme isteği yüklenemedi:', err)
        setError(getSupabaseErrorMessage(err, 'İstek yüklenemedi'))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [requestId])

  const localName = request?.local_player_name ?? ''

  // Sunucu da aynı kuralla atlar: iki isim aynı masadaysa birleştirmek skorlardan birini ezerdi
  const { mergeableGames, conflictCount } = useMemo(() => {
    const matching = filterGamesWithPlayer(games, localName)
    const sameName = localName.toLowerCase() === myName.toLowerCase()
    const conflicts = sameName ? [] : filterGamesWithPlayer(matching, myName)
    const conflictIds = new Set(conflicts.map((g) => g.id))
    return {
      mergeableGames: matching.filter((g) => !conflictIds.has(g.id)),
      conflictCount: conflicts.length,
    }
  }, [games, localName, myName])

  const respond = async (accept: boolean) => {
    if (!request) return
    setResponding(true)
    setError('')
    try {
      const result = await respondPlayerMerge(request.id, accept)
      dispatchPlayersRefresh()
      if (accept) setMergedGames(result.merged_games ?? 0)
      else navigate({ to: '/friends', replace: true })
    } catch (err: unknown) {
      console.error('Birleştirme yanıtı hatası:', err)
      setError(getSupabaseErrorMessage(err, 'İşlem başarısız'))
      setResponding(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-page flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (mergedGames !== null) {
    return (
      <div className="min-h-dvh bg-page flex flex-col justify-center px-4 max-w-lg mx-auto w-full">
        <EmptyState title="Oyunlar birleşti" text={`${mergedGames} oyun istatistiklerine eklendi.`}>
          <Link
            to="/profile"
            search={{ tab: 'stats' }}
            className="h-14 rounded-2xl bg-accent text-white text-lg font-semibold flex items-center justify-center"
          >
            İstatistiklerimi gör
          </Link>
        </EmptyState>
      </div>
    )
  }

  if (!request) {
    return (
      <div className="min-h-dvh bg-page flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-white">{error || 'Bu istek artık geçerli değil'}</p>
        <Link to="/friends" className="text-accent-bright font-semibold">
          Arkadaşlarıma dön
        </Link>
      </div>
    )
  }

  const requesterName = requester?.display_name ?? requester?.username ?? 'Arkadaşın'

  return (
    <div className="min-h-dvh bg-page flex flex-col pb-32">
      <PageHeader title="Birleştirme onayı" />

      <div className="flex-1 px-4 pt-2 max-w-lg mx-auto w-full flex flex-col gap-4">
        <section className="bg-surface rounded-3xl p-5 flex flex-col items-center text-center">
          <PlayerAvatar name={requesterName} userId={request?.requester_id} avatarUrl={requester?.avatar_url} size={88} />
          <p className="text-white text-lg font-semibold leading-snug mt-3">
            {requesterName}, "{localName}" oyuncusunun sen olduğunu söylüyor
          </p>
          <p className="text-soft mt-2">Onaylarsan aşağıdaki oyunlar senin istatistiklerine eklenir.</p>
        </section>

        {conflictCount > 0 && (
          <p className="bg-surface rounded-2xl px-4 py-3 text-gold">
            {conflictCount} oyunda iki isim de var, o oyunlar birleştirilmez ve aşağıda sayılmaz.
          </p>
        )}

        {mergeableGames.length > 0 ? (
          <PlayerStats
            playerName={localName}
            games={mergeableGames}
            roundsByGame={roundsByGame}
            showHistory
          />
        ) : (
          <p className="text-soft text-center py-8">
            Bu oyuncunun biten oyunu yok.
          </p>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-surface pb-safe z-40">
        <div className="max-w-lg mx-auto px-4 pt-3">
          {error && <p className="text-danger text-sm text-center mb-2">{error}</p>}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => respond(false)}
              disabled={responding}
              className="flex-1 h-14 bg-raised disabled:opacity-50 text-white font-medium rounded-2xl"
            >
              Ben değilim
            </button>
            <button
              type="button"
              onClick={() => respond(true)}
              disabled={responding}
              className="flex-[2] h-14 bg-accent active:bg-accent-hover disabled:opacity-50 text-white text-lg font-semibold rounded-2xl"
            >
              {responding ? '...' : 'Evet, benim'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
