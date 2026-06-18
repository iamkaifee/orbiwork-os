'use client'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Loader2, Shield, User } from 'lucide-react'
import api from '@/lib/api'
import { useAuthStore } from '@/store/auth.store'
import { toast } from '@/components/ui/Toast'

export default function SettingsPage() {
  const { user } = useAuthStore()
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const changePassword = useMutation({
    mutationFn: (dto: any) => api.post('/auth/change-password', dto),
    onSuccess: () => {
      toast.success('Password changed', 'Please login again with your new password')
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
    },
    onError: (err: any) => toast.error('Failed', err.response?.data?.message),
  })

  const handleSubmit = () => {
    if (form.newPassword !== form.confirmPassword) {
      setMsg({ type: 'error', text: 'Passwords do not match' })
      return
    }
    setMsg(null)
    changePassword.mutate({ currentPassword: form.currentPassword, newPassword: form.newPassword })
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your account settings</p>
      </div>

      {/* Profile Info */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <User className="w-5 h-5 text-blue-500" />
          <h2 className="font-semibold text-foreground">Profile Information</h2>
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm">
          {[
            ['Name', `${user?.firstName} ${user?.lastName}`],
            ['Email', user?.email || ''],
            ['Employee ID', user?.employeeId || '—'],
            ['Role', user?.role?.replace('_', ' ') || ''],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-muted-foreground">{label}</p>
              <p className="font-medium text-foreground mt-0.5">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Change Password */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <Shield className="w-5 h-5 text-blue-500" />
          <h2 className="font-semibold text-foreground">Change Password</h2>
        </div>

        {msg && (
          <div className={`rounded-xl p-3 mb-4 text-sm ${msg.type === 'success' ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800' : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800'}`}>
            {msg.text}
          </div>
        )}

        <div className="space-y-3">
          {[
            ['currentPassword', 'Current Password'],
            ['newPassword', 'New Password'],
            ['confirmPassword', 'Confirm New Password'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="text-sm text-muted-foreground block mb-1">{label}</label>
              <input
                type="password"
                value={(form as any)[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                placeholder="••••••••"
                className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:border-blue-500"
              />
            </div>
          ))}
          <button
            onClick={handleSubmit}
            disabled={!form.currentPassword || !form.newPassword || !form.confirmPassword || changePassword.isPending}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-6 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors mt-2"
          >
            {changePassword.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Change Password
          </button>
        </div>
      </div>
    </div>
  )
}
