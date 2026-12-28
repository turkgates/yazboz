import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Check, Pencil, X } from 'lucide-react'
import { uploadAvatar, getSessionUser, getLocalSession } from '@/lib/supabase'
import { checkUsernameAvailable, upsertProfile } from '@/lib/socialSupabase'
import { AvatarSheet } from '@/components/AvatarPicker'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { SaveButton } from '@/components/ui/SaveButton'
import { TextField } from '@/components/ui/TextField'
import { AVATAR_URLS } from '@/lib/avatars'

export const Route = createFileRoute('/onboarding')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: OnboardingPage,
})

const USERNAME_RE = /^[a-z0-9_]{3,20}$/

type UsernameStatus = 'idle' | 'checking' | 'ok' | 'taken' | 'invalid'

const USERNAME_HINT: Record<UsernameStatus, { text: string; tone: string }> = {
  idle: { text: 'Arkadaşların seni bununla bulur, sonradan değişmez.', tone: 'text-muted' },
  checking: { text: 'Bakılıyor...', tone: 'text-muted' },
  ok: { text: 'Bu ad senin olabilir', tone: 'text-minus' },
  taken: { text: 'Bu ad alınmış, başka bir tane dene', tone: 'text-danger' },
  invalid: { text: 'En az 3 karakter: küçük harf, rakam ya da _', tone: 'text-gold' },
}

function OnboardingPage() {
  const navigate = useNavigate()

  const [userId, setUserId] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle')
  // Kimse boş simgeyle başlamasın diye hazır bir görünüm seçili gelir
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    () => AVATAR_URLS[Math.floor(Math.random() * AVATAR_URLS.length)]
  )
  const [photo, setPhoto] = useState<File | null>(null)
  const [pickingAvatar, setPickingAvatar] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    getSessionUser().then(({ data }) => {
      if (data.user) setUserId(data.user.id)
    })
  }, [])

  const onUsernameChange = (value: string) => {
    const next = value.toLowerCase().replace(/[^a-z0-9_]/g, '')
    setUsername(next)
    // Önceki yazının geç gelen yanıtı yenisinin üstüne yazmasın
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!next) { setUsernameStatus('idle'); return }
    if (!USERNAME_RE.test(next)) { setUsernameStatus('invalid'); return }
    setUsernameStatus('checking')
    debounceRef.current = setTimeout(async () => {
      const available = await checkUsernameAvailable(next)
      setUsernameStatus(available ? 'ok' : 'taken')
    }, 500)
  }

  const handleSubmit = async () => {
    setSaving(true)
    setError('')
    try {
      const { error: saveError } = await upsertProfile(userId, {
        username,
        display_name: displayName.trim(),
        avatar_url: photo ? await uploadAvatar(photo, userId) : avatarUrl,
      })
      if (saveError) throw saveError
      navigate({ to: '/home' })
    } catch (err: unknown) {
      console.error('Onboarding kayıt hatası:', err)
      setError(navigator.onLine ? 'Kaydedilemedi, tekrar dene' : 'Kaydetmek için internet gerekiyor')
    } finally {
      setSaving(false)
    }
  }

  const hint = USERNAME_HINT[usernameStatus]
  const missing = !displayName.trim() ? 'Adını yaz' : usernameStatus !== 'ok' ? 'Kullanıcı adı seç' : null

  return (
    <div className="min-h-dvh bg-page flex flex-col">
      <div className="flex-1 w-full max-w-lg mx-auto px-5 pt-[calc(env(safe-area-inset-top)+2.5rem)] flex flex-col gap-6">
        <div className="flex flex-col items-center text-center">
          <button type="button" aria-label="Görünümünü değiştir" onClick={() => setPickingAvatar(true)} className="relative">
            <PlayerAvatar name={displayName} avatarUrl={avatarUrl} size={136} />
            <span className="absolute bottom-0 right-0 w-11 h-11 rounded-full bg-tile text-tile-ink ring-4 ring-page flex items-center justify-center">
              <Pencil size={18} />
            </span>
          </button>
          <h1 className="text-white text-3xl font-semibold mt-5">Masaya hoş geldin</h1>
          <p className="text-soft mt-1">Görünümünü ve adını seç, oynamaya başla.</p>
        </div>

        <TextField
          label="Adın"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Yazbozda görünen ad"
          autoComplete="name"
          maxLength={40}
        />
        <TextField
          label="Kullanıcı adın"
          value={username}
          onChange={(e) => onUsernameChange(e.target.value)}
          placeholder="ornek_ad"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={20}
          leading="@"
          trailing={<UsernameIcon status={usernameStatus} />}
          hint={<span className={hint.tone}>{hint.text}</span>}
        />
      </div>

      <div className="w-full max-w-lg mx-auto px-5 pt-6 pb-safe">
        {error && <p className="text-danger text-center mb-3">{error}</p>}
        <SaveButton saving={saving} missing={missing} onClick={() => void handleSubmit()} />
      </div>

      <AnimatePresence>
        {pickingAvatar && (
          <AvatarSheet
            name={displayName}
            value={avatarUrl}
            onPick={(url) => {
              setPhoto(null)
              setAvatarUrl(url)
              setPickingAvatar(false)
            }}
            onPhoto={(file) => {
              setPhoto(file)
              setAvatarUrl(URL.createObjectURL(file))
              setPickingAvatar(false)
            }}
            onClose={() => setPickingAvatar(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function UsernameIcon({ status }: { status: UsernameStatus }) {
  if (status === 'checking') {
    return <span className="w-5 h-5 border-2 border-soft border-t-transparent rounded-full animate-spin shrink-0" />
  }
  if (status === 'ok') return <Check size={22} className="text-minus shrink-0" />
  if (status === 'taken') return <X size={22} className="text-danger shrink-0" />
  return null
}
