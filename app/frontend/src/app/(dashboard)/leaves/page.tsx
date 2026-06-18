'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Plus, Check, X, Loader2, Calendar } from 'lucide-react'
import api from '@/lib/api'
import { cn, formatDate, getStatusColor } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'
import { toast } from '@/components/ui/Toast'

const LEAVE_TYPES = ['SICK', 'CASUAL', 'EMERGENCY', 'ANNUAL']

export default function LeavesPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'HR_MANAGER'
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ type: 'SICK', startDate: '', endDate: '', reason: '' })

  const { data: myLeaves } = useQuery({
    queryKey: ['my-leaves'],
    queryFn: () => api.get('/leaves/my').then((r) => r.data.data),
  })

  const { data: allLeaves } = useQuery({
    queryKey: ['all-leaves'],
    queryFn: () => api.get('/leaves').then((r) => r.data.data),
    enabled: isAdmin,
  })

  const requestLeave = useMutation({
    mutationFn: (dto: any) => api.post('/leaves', dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-leaves'] })
      setShowCreate(false)
      setForm({ type: 'SICK', startDate: '', endDate: '', reason: '' })
      toast.success('Leave request submitted')
    },
    onError: (e: any) => toast.error('Failed', e?.response?.data?.message),
  })

  const approveLeave = useMutation({
    mutationFn: (id: string) => api.post(`/leaves/${id}/approve`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['all-leaves'] }); toast.success('Leave approved') },
    onError: (e: any) => toast.error('Failed', e?.response?.data?.message),
  })

  const rejectLeave = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/leaves/${id}/reject`, { reason }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['all-leaves'] }); toast.success('Leave rejected') },
    onError: (e: any) => toast.error('Failed', e?.response?.data?.message),
  })

  const leaves = isAdmin ? (allLeaves?.leaves || []) : (myLeaves?.leaves || [])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Leave Management</h1>
          <p className="text-sm text-muted-foreground">Manage employee leave requests</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Request Leave
        </button>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-card border border-border rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <h2 className="text-lg font-semibold text-foreground">Request Leave</h2>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:border-blue-500"
            >
              {LEAVE_TYPES.map((t) => <option key={t} value={t}>{t} Leave</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Start Date</label>
                <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500 mt-1" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">End Date</label>
                <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500 mt-1" />
              </div>
            </div>
            <textarea
              placeholder="Reason for leave *"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              rows={3}
              className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:border-blue-500 resize-none"
            />
            <div className="flex gap-3">
              <button onClick={() => setShowCreate(false)} className="flex-1 border border-border text-foreground py-2.5 rounded-xl hover:bg-muted transition-colors text-sm">Cancel</button>
              <button
                onClick={() => requestLeave.mutate(form)}
                disabled={!form.startDate || !form.endDate || !form.reason || requestLeave.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {requestLeave.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Submit
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {isAdmin && <th className="text-left px-4 py-3 text-muted-foreground font-medium">Employee</th>}
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Type</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Start</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">End</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Days</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Status</th>
                {isAdmin && <th className="text-left px-4 py-3 text-muted-foreground font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {leaves.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 5} className="text-center py-10 text-muted-foreground">
                    <Calendar className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No leave records
                  </td>
                </tr>
              ) : leaves.map((leave: any) => (
                <tr key={leave.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{leave.user?.firstName} {leave.user?.lastName}</p>
                      <p className="text-xs text-muted-foreground">{leave.user?.employeeId}</p>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-xs px-2 py-0.5 rounded font-medium">{leave.type}</span>
                  </td>
                  <td className="px-4 py-3 text-foreground">{formatDate(leave.startDate)}</td>
                  <td className="px-4 py-3 text-foreground">{formatDate(leave.endDate)}</td>
                  <td className="px-4 py-3 text-foreground">{leave.totalDays}d</td>
                  <td className="px-4 py-3">
                    <span className={cn('px-2 py-1 rounded-md text-xs font-medium', getStatusColor(leave.status))}>
                      {leave.status}
                    </span>
                  </td>
                  {isAdmin && leave.status === 'PENDING' && (
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => approveLeave.mutate(leave.id)}
                          className="w-7 h-7 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-lg flex items-center justify-center hover:bg-green-200 transition-colors">
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => {
                          const r = prompt('Reason?') || 'Rejected'
                          rejectLeave.mutate({ id: leave.id, reason: r })
                        }}
                          className="w-7 h-7 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg flex items-center justify-center hover:bg-red-200 transition-colors">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  )}
                  {isAdmin && leave.status !== 'PENDING' && <td className="px-4 py-3" />}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
