'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Clock, LogIn, LogOut, AlertCircle, CheckCircle } from 'lucide-react'
import api from '@/lib/api'
import { cn, formatDate, formatTime, getStatusColor } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'
import { toast } from '@/components/ui/Toast'
import type { Attendance } from '@/types'

function TodayCard() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['attendance-today'],
    queryFn: () => api.get('/attendance/today').then((r) => r.data.data),
  })

  const checkIn = useMutation({
    mutationFn: () => api.post('/attendance/check-in'),
    onSuccess: (r: any) => {
      qc.invalidateQueries({ queryKey: ['attendance-today'] })
      toast.success('Checked in!', r.data?.data?.isLate ? 'You are late today' : 'Good morning!')
    },
    onError: (e: any) => toast.error('Check-in failed', e?.response?.data?.message),
  })

  const checkOut = useMutation({
    mutationFn: () => api.post('/attendance/check-out'),
    onSuccess: (r: any) => {
      qc.invalidateQueries({ queryKey: ['attendance-today'] })
      const hours = r.data?.data?.workingHours
      toast.success('Checked out!', hours ? `Worked ${hours} hours today` : undefined)
    },
    onError: (e: any) => toast.error('Check-out failed', e?.response?.data?.message),
  })

  if (isLoading) return <div className="bg-card border border-border rounded-2xl p-6 animate-pulse h-40" />

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border rounded-2xl p-6"
    >
      <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
        <Clock className="w-4 h-4 text-blue-500" />
        Today&apos;s Attendance
      </h3>

      <div className="grid grid-cols-2 gap-4 mb-5">
        <div className="bg-muted rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Check In</p>
          <p className="font-semibold text-foreground">
            {data?.attendance?.checkIn ? formatTime(data.attendance.checkIn) : '—'}
          </p>
        </div>
        <div className="bg-muted rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Check Out</p>
          <p className="font-semibold text-foreground">
            {data?.attendance?.checkOut ? formatTime(data.attendance.checkOut) : '—'}
          </p>
        </div>
      </div>

      {data?.attendance?.isLate && (
        <div className="flex items-center gap-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 mb-4 text-yellow-700 dark:text-yellow-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          Late by {data.attendance.lateMinutes} minutes
        </div>
      )}

      <div className="flex gap-3">
        {!data?.hasCheckedIn && (
          <button
            onClick={() => checkIn.mutate()}
            disabled={checkIn.isPending}
            className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white py-2.5 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            {checkIn.isPending ? 'Checking in...' : 'Check In'}
          </button>
        )}
        {data?.hasCheckedIn && !data?.hasCheckedOut && (
          <button
            onClick={() => checkOut.mutate()}
            disabled={checkOut.isPending}
            className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white py-2.5 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {checkOut.isPending ? 'Checking out...' : 'Check Out'}
          </button>
        )}
        {data?.hasCheckedOut && (
          <div className="flex-1 flex items-center justify-center gap-2 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-xl py-2.5 text-sm font-medium">
            <CheckCircle className="w-4 h-4" />
            Completed for today
          </div>
        )}
      </div>
    </motion.div>
  )
}

export default function AttendancePage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'HR_MANAGER'
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['attendance-list', page, isAdmin],
    queryFn: () =>
      api.get(isAdmin ? '/attendance' : '/attendance/my', { params: { page, limit: 15 } })
        .then((r) => r.data.data),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Attendance</h1>
        <p className="text-sm text-muted-foreground">Track daily attendance records</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <TodayCard />

        <div className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Attendance History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {isAdmin && <th className="text-left px-4 py-3 text-muted-foreground font-medium">Employee</th>}
                  <th className="text-left px-4 py-3 text-muted-foreground font-medium">Date</th>
                  <th className="text-left px-4 py-3 text-muted-foreground font-medium">Check In</th>
                  <th className="text-left px-4 py-3 text-muted-foreground font-medium">Check Out</th>
                  <th className="text-left px-4 py-3 text-muted-foreground font-medium">Hours</th>
                  <th className="text-left px-4 py-3 text-muted-foreground font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? Array(5).fill(0).map((_, i) => (
                      <tr key={i} className="border-b border-border">
                        {Array(isAdmin ? 6 : 5).fill(0).map((_, j) => (
                          <td key={j} className="px-4 py-3">
                            <div className="h-4 bg-muted rounded animate-pulse" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : data?.records?.map((record: Attendance & { user?: any }) => (
                      <tr key={record.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                        {isAdmin && (
                          <td className="px-4 py-3">
                            <p className="font-medium text-foreground">{record.user?.firstName} {record.user?.lastName}</p>
                            <p className="text-xs text-muted-foreground">{record.user?.employeeId}</p>
                          </td>
                        )}
                        <td className="px-4 py-3 text-foreground">{formatDate(record.date)}</td>
                        <td className="px-4 py-3 text-foreground">{record.checkIn ? formatTime(record.checkIn) : '—'}</td>
                        <td className="px-4 py-3 text-foreground">{record.checkOut ? formatTime(record.checkOut) : '—'}</td>
                        <td className="px-4 py-3 text-foreground">{record.workingHours ? `${record.workingHours}h` : '—'}</td>
                        <td className="px-4 py-3">
                          <span className={cn('px-2 py-1 rounded-md text-xs font-medium', getStatusColor(record.status))}>
                            {record.status}
                          </span>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {data?.meta && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
              <span className="text-muted-foreground">Total: {data.meta.total} records</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 rounded-lg border border-border hover:bg-muted disabled:opacity-40 text-foreground"
                >Prev</button>
                <span className="px-3 py-1.5 text-muted-foreground">{page} / {data.meta.totalPages}</span>
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= data.meta.totalPages}
                  className="px-3 py-1.5 rounded-lg border border-border hover:bg-muted disabled:opacity-40 text-foreground"
                >Next</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
