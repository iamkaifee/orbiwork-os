'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Plus, Bell, Trash2, Loader2 } from 'lucide-react'
import api from '@/lib/api'
import { formatDateTime } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'

export default function NoticesPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'HR_MANAGER'
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ title: '', content: '', expiresAt: '' })

  const { data, isLoading } = useQuery({
    queryKey: ['notices'],
    queryFn: () => api.get('/notices').then((r) => r.data.data),
  })

  const createNotice = useMutation({
    mutationFn: (dto: any) => api.post('/notices', dto),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notices'] }); setShowCreate(false); setForm({ title: '', content: '', expiresAt: '' }) },
  })

  const deleteNotice = useMutation({
    mutationFn: (id: string) => api.delete(`/notices/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notices'] }),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Notice Board</h1>
          <p className="text-sm text-muted-foreground">Company announcements and updates</p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowCreate(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors">
            <Plus className="w-4 h-4" />
            Post Notice
          </button>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-card border border-border rounded-2xl p-6 w-full max-w-lg space-y-4"
          >
            <h2 className="text-lg font-semibold text-foreground">Post Notice</h2>
            <input placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:border-blue-500" />
            <textarea placeholder="Content *" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })}
              rows={5} className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:border-blue-500 resize-none" />
            <div>
              <label className="text-xs text-muted-foreground">Expires At (optional)</label>
              <input type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500 mt-1" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowCreate(false)} className="flex-1 border border-border text-foreground py-2.5 rounded-xl hover:bg-muted text-sm">Cancel</button>
              <button
                onClick={() => createNotice.mutate(form)}
                disabled={!form.title || !form.content || createNotice.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2"
              >
                {createNotice.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Publish
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <div className="space-y-4">
        {isLoading
          ? Array(3).fill(0).map((_, i) => (
              <div key={i} className="bg-card border border-border rounded-2xl p-6 animate-pulse h-32" />
            ))
          : data?.notices?.length === 0
            ? (
              <div className="text-center py-20 text-muted-foreground">
                <Bell className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p>No notices yet</p>
              </div>
            )
            : data?.notices?.map((notice: any, i: number) => (
                <motion.div
                  key={notice.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-card border border-border rounded-2xl p-5 hover:shadow-sm transition-shadow"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-foreground">{notice.title}</h3>
                        <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{notice.content}</p>
                        <p className="text-xs text-muted-foreground mt-3">
                          Posted by {notice.createdBy?.firstName} {notice.createdBy?.lastName} • {formatDateTime(notice.publishedAt)}
                          {notice.expiresAt && ` • Expires ${formatDateTime(notice.expiresAt)}`}
                        </p>
                      </div>
                    </div>
                    {isAdmin && (
                      <button
                        onClick={() => deleteNotice.mutate(notice.id)}
                        className="w-8 h-8 flex items-center justify-center text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors flex-shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))
        }
      </div>
    </div>
  )
}
