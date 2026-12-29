import { useEffect, useState, type ReactNode } from 'react'
import { Check, Copy, UserPlus } from 'lucide-react'
import {
  fetchMyGroupSummaries,
  getSupabaseErrorMessage,
  searchProfileByUsername,
} from '@/lib/socialSupabase'
import { sendFriendRequest } from '@/lib/friendUtils'
import { Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import type { Profile } from '@/types'

type SearchResult = Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>

interface GroupSuggestion {
  id: string
  name: string
  avatarUrl: string | null
  groupName: string
}

export function AddFriendSheet({
  userId,
  username,
  friendIds,
  sentIds,
  incomingIds,
  onClose,
  onChanged,
}: {
  userId: string
  username: string | null
  friendIds: Set<string>
  sentIds: Set<string>
  incomingIds: Set<string>
  onClose: () => void
  onChanged: () => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<SearchResult | 'not_found' | null>(null)
  const [searching, setSearching] = useState(false)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [suggestions, setSuggestions] = useState<GroupSuggestion[]>([])

  useEffect(() => {
    fetchMyGroupSummaries(userId).then((groups) => {
      const seen = new Set<string>()
      const list: GroupSuggestion[] = []
      for (const group of groups) {
        for (const member of group.members) {
          if (member.user_id === userId || seen.has(member.user_id)) continue
          seen.add(member.user_id)
          list.push({
            id: member.user_id,
            name: member.name,
            avatarUrl: member.avatar_url,
            groupName: group.name,
          })
        }
      }
      setSuggestions(list)
    })
  }, [userId])

  const handleSearch = async () => {
    if (!query.trim()) return
    setSearching(true)
    setError('')
    const { data, error: searchError } = await searchProfileByUsername(query)
    if (searchError) {
      console.error('Arkadaş arama hatası:', searchError)
      setError('Arama başarısız')
    }
    setResult(data ?? 'not_found')
    setSearching(false)
  }

  const handleSend = async (receiverId: string, receiverName: string) => {
    setSendingId(receiverId)
    setError('')
    try {
      await sendFriendRequest(receiverId, receiverName)
      await onChanged()
    } catch (err: unknown) {
      console.error('İstek gönderme hatası:', err)
      setError(getSupabaseErrorMessage(err, 'İstek gönderilemedi'))
    } finally {
      setSendingId(null)
    }
  }

  const handleCopy = async () => {
    if (!username) return
    await navigator.clipboard.writeText(username)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const renderAction = (id: string, name: string) => {
    if (id === userId) return <span className="text-muted text-sm font-medium px-1 shrink-0">Bu sensin</span>
    if (friendIds.has(id)) return <span className="text-minus text-sm font-semibold px-1 shrink-0">Arkadaşsınız</span>
    if (sentIds.has(id)) return <span className="text-muted text-sm font-medium px-1 shrink-0">İstek gönderildi</span>

    return (
      <button
        type="button"
        onClick={() => handleSend(id, name)}
        disabled={!!sendingId}
        className="h-11 px-4 rounded-xl bg-accent disabled:opacity-50 text-white font-semibold flex items-center gap-2 shrink-0"
      >
        <UserPlus size={18} />
        {sendingId === id ? '...' : incomingIds.has(id) ? 'Kabul et' : 'Ekle'}
      </button>
    )
  }

  const visibleSuggestions = suggestions.filter((s) => !friendIds.has(s.id))

  return (
    <Sheet title="Arkadaş ekle" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void handleSearch()
        }}
      >
        <TextField
          label="Kullanıcı adı"
          hideLabel
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setResult(null)
            setError('')
          }}
          placeholder="kullanıcı adı"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          leading="@"
          trailing={
            <button
              type="submit"
              disabled={searching || !query.trim()}
              className="h-10 -mr-2 px-4 rounded-xl bg-accent disabled:bg-line disabled:text-muted text-white font-semibold shrink-0"
            >
              {searching ? '...' : 'Ara'}
            </button>
          }
        />
      </form>

      {error && <p className="text-danger">{error}</p>}
      {result === 'not_found' && <p className="text-soft text-center">Bu kullanıcı adıyla kimse bulunamadı</p>}

      {result && result !== 'not_found' && (
        <PersonRow
          name={result.display_name ?? '?'}
          userId={result.id}
          avatarUrl={result.avatar_url}
          detail={`@${result.username}`}
          action={renderAction(result.id, result.display_name ?? 'Kullanıcı')}
        />
      )}

      {visibleSuggestions.length > 0 && (
        <section>
          <p className="text-white text-lg font-semibold mb-3">Grubundakiler</p>
          <div className="flex flex-col gap-4">
            {visibleSuggestions.map((s) => (
              <PersonRow
                key={s.id}
                name={s.name}
                userId={s.id}
                avatarUrl={s.avatarUrl}
                detail={s.groupName}
                action={renderAction(s.id, s.name)}
              />
            ))}
          </div>
        </section>
      )}

      {username && (
        <button
          type="button"
          onClick={handleCopy}
          className="min-h-16 px-4 py-2 rounded-2xl bg-raised active:bg-line flex items-center gap-3 text-left"
        >
          <span className="flex-1 min-w-0">
            <span className="block text-soft text-sm">Seni eklemeleri için kullanıcı adın</span>
            <span className="block text-white text-lg font-medium truncate">@{username}</span>
          </span>
          <span className={`flex items-center gap-1.5 text-sm font-medium shrink-0 ${copied ? 'text-minus' : 'text-soft'}`}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? 'Kopyalandı' : 'Kopyala'}
          </span>
        </button>
      )}
    </Sheet>
  )
}

function PersonRow({
  name,
  userId,
  avatarUrl,
  detail,
  action,
}: {
  name: string
  userId: string
  avatarUrl: string | null
  detail: string
  action: ReactNode
}) {
  return (
    <div className="flex items-center gap-4">
      <PlayerAvatar name={name} userId={userId} avatarUrl={avatarUrl} size={56} />
      <div className="flex-1 min-w-0">
        <p className="text-white text-lg font-medium truncate">{name}</p>
        <p className="text-muted text-sm truncate">{detail}</p>
      </div>
      {action}
    </div>
  )
}
