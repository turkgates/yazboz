import { createFileRoute, Link, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { LogOut, Pencil } from 'lucide-react'
import { uploadAvatar, signOut, getSessionUser, getLocalSession } from '@/lib/supabase'
import {
  fetchUserProfile,
  upsertProfile,
  fetchFriends,
  fetchMyGroupSummaries,
  type GroupSummary,
} from '@/lib/socialSupabase'
import { dispatchPlayersRefresh } from '@/lib/friendUtils'
import type { Profile } from '@/types'
import { AvatarSheet } from '@/components/AvatarPicker'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayerStats } from '@/components/PlayerStats'
import { GroupRow } from '@/components/groups/GroupRow'
import { HeaderAction, PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { SaveButton } from '@/components/ui/SaveButton'
import { Segmented } from '@/components/ui/Segmented'
import { ConfirmDialog, Sheet } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'

export const Route = createFileRoute('/profile')({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => ({
    tab: search.tab === 'stats' || search.tab === 'groups' ? search.tab : undefined,
  }),
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: ProfilePage,
})

type Tab = 'stats' | 'groups'

function ProfilePage() {
  const navigate = useNavigate()
  const { tab: tabFromSearch } = Route.useSearch()

  const [userId, setUserId] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [groups, setGroups] = useState<GroupSummary[] | null>(null)
  const [friendCount, setFriendCount] = useState<number | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>(tabFromSearch ?? 'stats')
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState<'avatar' | 'edit' | 'logout' | null>(null)
  const [avatarError, setAvatarError] = useState('')

  useEffect(() => {
    if (tabFromSearch) setActiveTab(tabFromSearch)
  }, [tabFromSearch])

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await getSessionUser()
      if (!user) return
      setUserId(user.id)

      const { data } = await fetchUserProfile(user.id)
      if (data) setProfile(data)
      setLoading(false)

      const [groupList, friendsRes] = await Promise.all([fetchMyGroupSummaries(user.id), fetchFriends(user.id)])
      setGroups(groupList)
      setFriendCount(friendsRes.data?.length ?? 0)
    }
    load()
  }, [])

  // Seçilen görünüm hemen değişir, kaydedilemezse eskisine döner
  const saveAvatar = async (shown: string | null, getUrl: () => Promise<string | null>) => {
    const previous = profile?.avatar_url ?? null
    setOpen(null)
    setAvatarError('')
    setProfile((p) => p && { ...p, avatar_url: shown })
    try {
      const url = await getUrl()
      const { error } = await upsertProfile(userId, { avatar_url: url })
      if (error) throw error
      setProfile((p) => p && { ...p, avatar_url: url })
      setGroups(
        (list) =>
          list?.map((group) => ({
            ...group,
            members: group.members.map((m) => (m.user_id === userId ? { ...m, avatar_url: url } : m)),
          })) ?? null
      )
      dispatchPlayersRefresh()
    } catch (err: unknown) {
      console.error('Görsel kaydedilemedi:', err)
      setProfile((p) => p && { ...p, avatar_url: previous })
      setAvatarError(navigator.onLine ? 'Görsel kaydedilemedi, tekrar dene' : 'Görseli değiştirmek için internet gerekiyor')
    }
  }

  const handleLogout = async () => {
    await signOut()
    navigate({ to: '/auth' })
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-page flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const displayName = profile?.display_name ?? profile?.username ?? 'Kullanıcı'

  return (
    <div className="min-h-dvh bg-page flex flex-col pb-28">
      <PageHeader title="Profilim" back={false}>
        <HeaderAction label="Çıkış yap" icon={<LogOut size={20} />} onClick={() => setOpen('logout')} />
      </PageHeader>

      <div className="flex-1 px-4 pt-2 max-w-lg mx-auto w-full flex flex-col gap-6">
        <section className="flex flex-col items-center text-center">
          <button type="button" aria-label="Görünümünü değiştir" onClick={() => setOpen('avatar')} className="relative">
            <PlayerAvatar name={displayName} avatarUrl={profile?.avatar_url} size={128} />
            <span className="absolute bottom-0 right-0 w-11 h-11 rounded-full bg-tile text-tile-ink ring-4 ring-page flex items-center justify-center">
              <Pencil size={18} />
            </span>
          </button>
          {avatarError && <p className="text-danger mt-3">{avatarError}</p>}
          <h2 className="text-white text-2xl font-semibold mt-3 max-w-full truncate">{displayName}</h2>
          {profile?.username && <p className="text-muted">@{profile.username}</p>}
          {profile?.bio && <p className="text-soft mt-2 max-w-80">{profile.bio}</p>}
        </section>

        <div className="grid grid-cols-3 gap-2">
          <CountLink to="/friends" label="Arkadaş" value={friendCount} />
          <CountLink to="/groups" label="Grup" value={groups?.length ?? null} />
          <button
            type="button"
            onClick={() => setOpen('edit')}
            className="h-18 rounded-2xl bg-surface active:bg-raised text-white font-medium flex flex-col items-center justify-center gap-1"
          >
            <Pencil size={20} />
            <span className="text-soft text-sm">Bilgilerim</span>
          </button>
        </div>

        <Segmented
          options={[
            { value: 'stats' as Tab, label: 'İstatistikler' },
            { value: 'groups' as Tab, label: 'Gruplarım' },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />

        {activeTab === 'stats' &&
          (profile?.display_name ? (
            <PlayerStats playerName={profile.display_name} ownerUserId={userId} showHistory={false} />
          ) : (
            <p className="text-soft text-center py-8">İstatistiklerin için önce adını yaz.</p>
          ))}

        {activeTab === 'groups' &&
          (groups === null ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin" />
            </div>
          ) : groups.length === 0 ? (
            <EmptyState title="Henüz grubun yok" text="Birlikte oynadıklarınla kazanma sıralaması tutun.">
              <Link
                to="/groups"
                search={{ create: true }}
                className="h-14 rounded-2xl bg-accent text-white text-lg font-semibold flex items-center justify-center"
              >
                Grup kur
              </Link>
              <Link
                to="/join-group"
                className="h-14 rounded-2xl bg-raised text-white font-medium flex items-center justify-center"
              >
                Kodla katıl
              </Link>
            </EmptyState>
          ) : (
            <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
              {groups.map((group) => (
                <GroupRow key={group.id} group={group} />
              ))}
            </div>
          ))}
      </div>

      <AnimatePresence>
        {open === 'avatar' && (
          <AvatarSheet
            key="avatar"
            name={displayName}
            value={profile?.avatar_url ?? null}
            onPick={(url) => void saveAvatar(url, async () => url)}
            onPhoto={(file) => void saveAvatar(URL.createObjectURL(file), () => uploadAvatar(file, userId))}
            onClose={() => setOpen(null)}
          />
        )}
        {open === 'edit' && (
          <EditProfileSheet
            key="edit"
            userId={userId}
            name={profile?.display_name ?? ''}
            bio={profile?.bio ?? ''}
            onClose={() => setOpen(null)}
            onSaved={(fields) => setProfile((p) => p && { ...p, ...fields })}
          />
        )}
        {open === 'logout' && (
          <ConfirmDialog
            key="logout"
            message="Çıkış yapılsın mı?"
            detail="Oyunların hesabında kalır, yeniden girince görünür."
            confirmLabel="Çıkış yap"
            onCancel={() => setOpen(null)}
            onConfirm={() => void handleLogout()}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function CountLink({ to, label, value }: { to: '/friends' | '/groups'; label: string; value: number | null }) {
  return (
    <Link
      to={to}
      className="h-18 rounded-2xl bg-surface active:bg-raised flex flex-col items-center justify-center gap-1"
    >
      <span className="text-white font-score font-bold text-3xl leading-none tabular-nums">{value ?? '–'}</span>
      <span className="text-soft text-sm">{label}</span>
    </Link>
  )
}

function EditProfileSheet({
  userId,
  name: initialName,
  bio: initialBio,
  onClose,
  onSaved,
}: {
  userId: string
  name: string
  bio: string
  onClose: () => void
  onSaved: (fields: { display_name: string; bio: string | null }) => void
}) {
  const [name, setName] = useState(initialName)
  const [bio, setBio] = useState(initialBio)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    setSaving(true)
    setError('')
    const fields = { display_name: name.trim(), bio: bio.trim() || null }
    const { error: saveError } = await upsertProfile(userId, fields)
    if (saveError) {
      console.error('Profil güncelleme hatası:', saveError)
      setError(navigator.onLine ? 'Kaydedilemedi, tekrar dene' : 'Kaydetmek için internet gerekiyor')
      setSaving(false)
      return
    }
    onSaved(fields)
    onClose()
  }

  return (
    <Sheet
      title="Bilgilerim"
      onClose={() => !saving && onClose()}
      footer={
        <>
          {error && <p className="text-danger text-center mb-2">{error}</p>}
          <SaveButton saving={saving} missing={name.trim() ? null : 'Adını yaz'} onClick={() => void save()} />
        </>
      }
    >
      <TextField
        label="Adın"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Yazbozda görünen ad"
        maxLength={40}
      />
      <TextField
        label="Hakkında"
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        placeholder="İstersen kısa bir not"
        maxLength={100}
      />
    </Sheet>
  )
}
