import { useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { TextField } from '@/components/ui/TextField'

export function PasswordField({
  label,
  ...input
}: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false)
  return (
    <TextField
      {...input}
      label={label}
      type={visible ? 'text' : 'password'}
      required
      trailing={
        <button
          type="button"
          aria-label={visible ? 'Şifreyi gizle' : 'Şifreyi göster'}
          onClick={() => setVisible(!visible)}
          className="w-11 h-11 -mr-3 flex items-center justify-center text-soft shrink-0"
        >
          {visible ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      }
    />
  )
}
