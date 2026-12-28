import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useState } from 'react'
import { supabase, signIn, resetPassword, fetchProfile } from '@/lib/supabase'
import { AUTH_BUTTON, AuthLayout } from '@/components/layout/AuthLayout'
import { PasswordField } from '@/components/ui/PasswordField'
import { TextField } from '@/components/ui/TextField'

export const Route = createFileRoute('/auth')({
  beforeLoad: async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      throw redirect({ to: '/home' })
    }
  },
  component: AuthPage,
})

type AuthMode = 'login' | 'register' | 'forgot'

const COPY: Record<AuthMode, { title: string; text: string; submit: string }> = {
  login: { title: 'Giriş yap', text: 'Yazbozun kaldığı yerden devam etsin.', submit: 'Giriş yap' },
  register: { title: 'Hesap aç', text: 'Oyunların ve istatistiklerin kaybolmasın.', submit: 'Hesabımı aç' },
  forgot: { title: 'Şifreni yenile', text: 'E-postana bir bağlantı gönderelim.', submit: 'Bağlantı gönder' },
}

function AuthPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      if (mode === 'forgot') {
        const { error } = await resetPassword(email)
        if (error) {
          console.error('Reset password error:', error)
          throw error
        }
        setSuccess('Bağlantı e-postana gönderildi.')
      } else if (mode === 'register') {
        if (password !== confirmPassword) {
          setError('İki şifre aynı değil.')
          return
        }
        if (password.length < 6) {
          setError('Şifre en az 6 karakter olmalı.')
          return
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: undefined,
            data: {},
          },
        })

        if (error) {
          console.error('Signup error:', error)
          throw error
        }

        if (data.user) {
          const { data: profile } = await fetchProfile(data.user.id)
          if (!profile?.username) {
            navigate({ to: '/onboarding' })
          } else {
            navigate({ to: '/home' })
          }
        }
      } else {
        const { data: signInData, error } = await signIn(email, password)
        if (error) {
          console.error('Signin error:', error)
          throw error
        }
        if (signInData.user) {
          const { data: profile } = await fetchProfile(signInData.user.id)
          if (!profile?.username) {
            navigate({ to: '/onboarding' })
          } else {
            navigate({ to: '/home' })
          }
        }
      }
    } catch (err: unknown) {
      console.error('Auth error:', err)
      const message = err instanceof Error ? err.message : 'Bir hata oluştu, tekrar dene.'
      if (message.includes('Invalid login credentials')) {
        setError('E-posta ya da şifre yanlış.')
      } else if (message.includes('Email not confirmed')) {
        setError('Önce e-postana gelen bağlantıyla adresini doğrula.')
      } else if (message.includes('User already registered')) {
        setError('Bu e-posta zaten kayıtlı, giriş yap.')
      } else {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  const changeMode = (next: AuthMode) => {
    setMode(next)
    setError('')
    setSuccess('')
  }

  const { title, text, submit } = COPY[mode]

  return (
    <AuthLayout title={title} text={text}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <TextField
          label="E-posta"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ornek@eposta.com"
          autoComplete="email"
          required
        />
        {mode !== 'forgot' && (
          <PasswordField
            label="Şifre"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'register' ? 'En az 6 karakter' : undefined}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          />
        )}
        {mode === 'register' && (
          <PasswordField
            label="Şifre, bir daha"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />
        )}

        {error && <p role="alert" className="text-danger">{error}</p>}
        {success && <p role="status" className="text-minus">{success}</p>}

        <button type="submit" disabled={loading} className={AUTH_BUTTON}>
          {loading ? 'Bekle...' : submit}
        </button>
      </form>

      <div className="flex flex-col items-center gap-1">
        {mode === 'login' ? (
          <>
            <button
              type="button"
              onClick={() => changeMode('register')}
              className="w-full h-14 rounded-2xl bg-surface active:bg-raised text-white text-lg font-medium"
            >
              Yeni hesap aç
            </button>
            <button type="button" onClick={() => changeMode('forgot')} className="h-12 px-4 text-soft font-medium">
              Şifremi unuttum
            </button>
          </>
        ) : (
          <button type="button" onClick={() => changeMode('login')} className="h-12 px-4 text-soft font-medium">
            Hesabım var, giriş yap
          </button>
        )}
      </div>
    </AuthLayout>
  )
}
