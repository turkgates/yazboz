import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ArrowRight, UserMinus, UserPlus } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayerFormModal } from '@/components/players/PlayerFormModal'
import { Sheet, SheetAction } from '@/components/ui/Sheet'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { fetchPlayerSuggestionsWithSocial } from '@/lib/socialSupabase'

interface Candidate {
  name: string
  avatarUrl?: string | null
  userId?: string
  detail?: string
}

const fold = (text: string) => text.trim().toLocaleLowerCase('tr')

// Masadaki bir yere oturacak kişi: kayıtlı oyunculardan, arkadaşlardan ya da yazılan isimden
export function PlayerPickerSheet({
  title,
  userId,
  current,
  taken,
  onPick,
  onClose,
}: {
  title: string
  userId: string | null
  current: string
  taken: string[]
  onPick: (name: string) => void
  onClose: () => void
}) {
  const { players } = useSavedPlayers({ refresh: false })
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<Candidate[]>([])
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    setFound([])
    if (!userId || !query.trim() || !navigator.onLine) return
    let active = true
    const timer = setTimeout(async () => {
      const results = await fetchPlayerSuggestionsWithSocial(userId, query.trim())
      if (!active) return
      setFound(
        results.map((r) => ({
          name: r.name,
          avatarUrl: r.avatarUrl,
          userId: r.linkedUserId,
          detail: r.isSelf ? 'Sen' : r.isFriend ? 'Arkadaşın' : r.groupName,
        }))
      )
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query, userId])

  // Pencere sıradaki yer için açık kalabilir, arama ona taşınmasın
  const pick = (name: string) => {
    setQuery('')
    onPick(name)
  }

  const takenNames = new Set(taken.map(fold))
  const candidates = [
    ...players
      .filter((p) => fold(p.name).includes(fold(query)))
      .map((p): Candidate => ({ name: p.name, avatarUrl: p.avatar_url })),
    ...found,
  ].filter(
    (candidate, i, all) =>
      !takenNames.has(fold(candidate.name)) && all.findIndex((c) => fold(c.name) === fold(candidate.name)) === i
  )
  const typed = query.trim()
  const isNew = !!typed && !candidates.some((c) => fold(c.name) === fold(typed)) && !takenNames.has(fold(typed))

  return (
    <>
      <Sheet full title={title} onClose={onClose}>
        <input
          type="text"
          aria-label="Oyuncu adı"
          placeholder="İsim ara ya da yaz"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={20}
          className="w-full h-14 bg-page rounded-2xl px-4 text-white text-lg placeholder:text-muted outline-none focus:ring-2 focus:ring-tile"
        />

        {isNew && (
          <div className="flex flex-col gap-2">
            {navigator.onLine && (
              <SheetAction
                icon={<UserPlus size={20} />}
                label={`${typed} oyuncusunu kaydet`}
                detail="Görünümünü seç, sonraki oyunlarda listede dursun"
                onClick={() => setCreating(true)}
              />
            )}
            <SheetAction
              icon={<ArrowRight size={20} />}
              label={`Bu oyunda ${typed} olarak yaz`}
              onClick={() => pick(typed)}
            />
          </div>
        )}

        {candidates.length > 0 && (
          <div className="grid grid-cols-4 wide:grid-cols-8 gap-x-2 gap-y-5">
            {candidates.map((candidate) => (
              <button
                key={candidate.name}
                type="button"
                onClick={() => pick(candidate.name)}
                className="min-w-0 flex flex-col items-center gap-1.5"
              >
                <PlayerAvatar
                  name={candidate.name}
                  userId={candidate.userId}
                  avatarUrl={candidate.avatarUrl}
                  size={68}
                />
                <span className="max-w-full text-white text-sm font-medium truncate">{candidate.name}</span>
                {candidate.detail && (
                  <span className="max-w-full -mt-1.5 text-muted text-xs truncate">{candidate.detail}</span>
                )}
              </button>
            ))}
          </div>
        )}

        {candidates.length === 0 && !typed && (
          <p className="text-soft text-center py-6">Kayıtlı oyuncun yok. Yukarıya bir isim yaz.</p>
        )}

        {current && (
          <button
            type="button"
            onClick={() => pick('')}
            className="h-12 rounded-2xl text-danger font-medium flex items-center justify-center gap-2"
          >
            <UserMinus size={18} />
            {current} kalksın
          </button>
        )}
      </Sheet>

      <AnimatePresence>
        {creating && (
          <PlayerFormModal
            initialName={typed}
            onClose={() => setCreating(false)}
            onSaved={(player) => pick(player.name)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
