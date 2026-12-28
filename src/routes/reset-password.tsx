import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { supabase, initialAuthHash, updatePassword } from '@/lib/supabase'
import { AUTH_BUTTON, AuthLayout } from '@/components/layout/AuthLayout'
import { PasswordField } from '@/components/ui/PasswordField'

export const Route = createFileRoute('/reset-password')({
  component: ResetPasswordPage,
})

type PageState = 'checking' | 'ready' | 'invalid' | 'done'

// Şifre yalnızca e-postadaki kurtarma bağlantısıyla gelen oturumda değiştirilebilir
const isRecoveryLink = new URLSearchParams(initialAuthHash.slice(1)).get('type') === 'recovery'

function ResetPasswordPage() {
  const navigate = useNavigate()
  const [pageState, setPageState] = useState<PageState>(isRecoveryLink ? 'checking' : 'invalid')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isRecoveryLink) return
    supabase.auth.getSession().then(({ data }) => {
      setPageState(data.session ? 'ready' : 'invalid')
    })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError('İki şifre aynı değil.')
      return
    }
    if (password.length < 6) {
      setError('Şifre en az 6 karakter olmalı.')
      return
    }

    setLoading(true)
    const { error: updateError } = await updatePassword(password)
    setLoading(false)

    if (updateError) {
      console.error('Update password error:', updateError)
      setError(
        updateError.message.includes('different from the old password')
          ? 'Yeni şifre eskisinden farklı olmalı.'
          : updateError.message
      )
      return
    }

    setPageState('done')
  }

  if (pageState === 'checking') {
    return (
      <div className="min-h-dvh bg-page flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (pageState === 'invalid') {
    return (
      <AuthLayout
        title="Bağlantı geçersiz"
        text="Süresi dolmuş ya da daha önce kullanılmış. Giriş ekranından yenisini isteyebilirsin."
      >
        <button type="button" onClick={() => navigate({ to: '/auth', replace: true })} className={AUTH_BUTTON}>
          Giriş ekranına dön
        </button>
      </AuthLayout>
    )
  }

  if (pageState === 'done') {
    return (
      <AuthLayout title="Şifren yenilendi" text="Bundan sonra yeni şifrenle gir.">
        <button type="button" onClick={() => navigate({ to: '/home', replace: true })} className={AUTH_BUTTON}>
          Oyunlarıma git
        </button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Yeni şifre" text="Hesabın için yeni bir şifre belirle.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <PasswordField
          label="Yeni şifre"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="En az 6 karakter"
          autoComplete="new-password"
        />
        <PasswordField
          label="Yeni şifre, bir daha"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
        />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button type="submit" disabled={loading} className={AUTH_BUTTON}>
          {loading ? 'Bekle...' : 'Şifremi yenile'}
        </button>
      </form>
    </AuthLayout>
  )
}
