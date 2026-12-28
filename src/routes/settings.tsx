import { createFileRoute, Link, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence } from 'framer-motion'
import { signOut, getSessionUser, getLocalSession } from '@/lib/supabase'
import { useSettingsStore } from '@/stores/gameStore'
import { fetchUserProfile } from '@/lib/socialSupabase'
import type { Color, Profile } from '@/types'
import { COLOR_LABELS, COLOR_HEX, DEFAULT_SETTINGS } from '@/types'
import { ChevronRight, LogOut, RotateCcw } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { ConfirmDialog } from '@/components/ui/Sheet'
import { PageHeader } from '@/components/layout/PageHeader'
import { NumberStepper } from '@/components/ui/NumberStepper'

export const Route = createFileRoute('/settings')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: SettingsPage,
})

const COLORS: Color[] = ['black', 'red', 'yellow', 'green']
const DEFAULTS_TEXT = COLORS.map((color) => `${COLOR_LABELS[color]} ×${DEFAULT_SETTINGS.colorMultipliers[color]}`).join(', ')

function SettingsPage() {
  const navigate = useNavigate()
  const { settings, updateSettings, resetSettings } = useSettingsStore()
  const [email, setEmail] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [confirm, setConfirm] = useState<'reset' | 'logout' | null>(null)

  useEffect(() => {
    getSessionUser().then(({ data }) => {
      if (!data.user) return
      setEmail(data.user.email ?? '')
      fetchUserProfile(data.user.id).then((res) => setProfile(res.data))
    })
  }, [])

  const handleSignOut = async () => {
    await signOut()
    navigate({ to: '/auth' })
  }

  const updateMultiplier = (color: Color, value: number) => {
    updateSettings({
      colorMultipliers: { ...settings.colorMultipliers, [color]: Math.max(1, Math.min(20, value)) },
    })
  }

  const updateBonus = (color: Color, value: number) => {
    updateSettings({
      winnerBonus: { ...settings.winnerBonus, [color]: Math.max(1, Math.min(999, value)) },
    })
  }

  return (
    <div className="min-h-dvh bg-page flex flex-col">
      <PageHeader title="Ayarlar" back={false}>
        <button
          type="button"
          onClick={() => setConfirm('reset')}
          className="h-11 px-2 flex items-center gap-1.5 text-soft font-medium"
        >
          <RotateCcw size={16} />
          Sıfırla
        </button>
      </PageHeader>

      <div className="flex-1 px-4 pt-2 pb-28 max-w-lg mx-auto w-full flex flex-col gap-6">
        {profile && (
          <Link to="/profile" className="bg-surface active:bg-raised rounded-3xl p-4 flex items-center gap-4">
            <PlayerAvatar name={profile.display_name ?? '?'} avatarUrl={profile.avatar_url} size={64} />
            <span className="flex-1 min-w-0">
              <span className="block text-white text-lg font-semibold truncate">{profile.display_name}</span>
              <span className="block text-muted text-sm truncate">{email}</span>
            </span>
            <ChevronRight size={18} className="text-muted shrink-0" />
          </Link>
        )}

        <section>
          <h2 className="text-white text-lg font-semibold px-1">Renkler</h2>
          <p className="text-soft text-sm mt-0.5 mb-3 px-1">
            Kalan taşın kaçla çarpılacağı ve bitenin yazdığı. Yeni açılan oyunlarda geçerli olur.
          </p>
          <div className="bg-surface rounded-3xl divide-y divide-line/60">
            {COLORS.map((color) => (
              <div key={color} className="p-4">
                <div className="flex items-center gap-3">
                  <span
                    className="w-9 h-11 rounded-lg border border-white/15 shrink-0"
                    style={{ backgroundColor: COLOR_HEX[color] }}
                  />
                  <p className="text-white text-lg font-medium">{COLOR_LABELS[color]}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <Setting label="Çarpan">
                    <NumberStepper
                      value={settings.colorMultipliers[color]}
                      onChange={(v) => updateMultiplier(color, v)}
                      min={1}
                      max={20}
                      prefix="×"
                    />
                  </Setting>
                  <Setting label="Bitene">
                    <NumberStepper
                      value={settings.winnerBonus[color]}
                      onChange={(v) => updateBonus(color, v)}
                      min={1}
                      max={999}
                      step={5}
                      prefix="-"
                    />
                  </Setting>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-surface rounded-3xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-white text-lg font-medium">El sayısı</p>
            <p className="text-soft text-sm">Yeni oyun bu sayıyla açılır</p>
          </div>
          <NumberStepper
            value={settings.defaultRounds}
            onChange={(v) => updateSettings({ defaultRounds: v })}
            min={1}
            max={50}
          />
        </section>

        <button
          type="button"
          onClick={() => setConfirm('logout')}
          className="h-14 rounded-2xl text-danger font-medium flex items-center justify-center gap-2"
        >
          <LogOut size={20} />
          Çıkış yap
        </button>
      </div>

      <AnimatePresence>
        {confirm === 'reset' && (
          <ConfirmDialog
            key="reset"
            message="Ayarlar başa dönsün mü?"
            detail={`${DEFAULTS_TEXT} ve ${DEFAULT_SETTINGS.defaultRounds} el olur.`}
            confirmLabel="Başa döndür"
            onCancel={() => setConfirm(null)}
            onConfirm={() => {
              resetSettings()
              setConfirm(null)
            }}
          />
        )}
        {confirm === 'logout' && (
          <ConfirmDialog
            key="logout"
            message="Çıkış yapılsın mı?"
            detail="Oyunların hesabında kalır, yeniden girince görünür."
            confirmLabel="Çıkış yap"
            onCancel={() => setConfirm(null)}
            onConfirm={() => void handleSignOut()}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-soft text-sm mb-1.5">{label}</p>
      {children}
    </div>
  )
}
