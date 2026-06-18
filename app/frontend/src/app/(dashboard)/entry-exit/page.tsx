'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { DoorOpen, DoorClosed, Check, X, KeyRound, Loader2 } from 'lucide-react'
import api from '@/lib/api'
import { cn, formatDateTime, getStatusColor } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'

function EmployeeEntryExitCard() {
  const qc = useQueryClient()
  const [code, setCode] = useState('')
  const [tab, setTab] = useState<'entry' | 'exit'>('entry')

  const { data: myRequests } = useQuery({
    queryKey: ['my-requests'],
    queryFn: () => api.get('/entry-exit/my').then((r) => r.data.data),
    refetchInterval: 10000,
  })

  const requestEntry = useMutation({
    mutationFn: (note?: string) => api.post('/entry-exit/entry/request', { note }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-requests'] }),
  })

  const verifyCode = useMutation({
    mutationFn: (c: string) => api.post('/entry-exit/entry/verify', { code: c }),
    onSuccess: () => { setCode(''); qc.invalidateQueries({ queryKey: ['my-requests'] }) },
  })

  const requestExit = useMutation({
    mutationFn: (reason?: string) => api.post('/entry-exit/exit/request', { reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-requests'] }),
  })

  const pendingEntry = myRequests?.entryRequests?.find((r: any) => r.status === 'PENDING')
  const approvedEntry = myRequests?.entryRequests?.find((r: any) => r.status === 'APPROVED')
  const pendingExit = myRequests?.exitRequests?.find((r: any) => r.status === 'PENDING')

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="flex border-b border-border">
        {(['entry', 'exit'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'flex-1 py-3 text-sm font-medium transition-colors',
              tab === t ? 'bg-blue-600 text-white' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t === 'entry' ? 'Office Entry' : 'Office Exit'}
          </button>
        ))}
      </div>

      <div className="p-6 space-y-4">
        {tab === 'entry' ? (
          <>
            {!pendingEntry && !approvedEntry && (
              <button
                onClick={() => requestEntry.mutate(undefined)}
                disabled={requestEntry.isPending}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {requestEntry.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <DoorOpen className="w-4 h-4" />}
                Request Entry
              </button>
            )}
            {pendingEntry && (
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-4 text-center">
                <p className="text-yellow-700 dark:text-yellow-400 font-medium">Waiting for boss approval...</p>
                <p className="text-yellow-600 dark:text-yellow-500 text-sm mt-1">Requested at {formatDateTime(pendingEntry.requestedAt)}</p>
              </div>
            )}
            {approvedEntry && (
              <div className="space-y-3">
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-xl p-4 text-center">
                  <p className="text-green-700 dark:text-green-400 font-medium">Entry Approved!</p>
                  <p className="text-green-600 dark:text-green-500 text-sm mt-1">Check your email for the access code</p>
                </div>
                <div className="flex gap-2">
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Enter 6-digit access code"
                    maxLength={6}
                    className="flex-1 bg-muted border border-border rounded-xl px-4 py-3 text-foreground text-center text-xl tracking-widest font-mono focus:outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={() => verifyCode.mutate(code)}
                    disabled={code.length !== 6 || verifyCode.isPending}
                    className="px-4 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-xl font-medium transition-colors"
                  >
                    {verifyCode.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <KeyRound className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {!pendingExit ? (
              <button
                onClick={() => requestExit.mutate(undefined)}
                disabled={requestExit.isPending}
                className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {requestExit.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <DoorClosed className="w-4 h-4" />}
                Request Exit
              </button>
            ) : (
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-4 text-center">
                <p className="text-yellow-700 dark:text-yellow-400 font-medium">Exit request pending...</p>
                <p className="text-yellow-600 dark:text-yellow-500 text-sm mt-1">Requested at {formatDateTime(pendingExit.requestedAt)}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function AdminRequestsPanel() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'entry' | 'exit'>('entry')

  const { data: entryData } = useQuery({
    queryKey: ['entry-requests'],
    queryFn: () => api.get('/entry-exit/entry', { params: { status: 'PENDING' } }).then((r) => r.data.data),
    refetchInterval: 10000,
  })

  const { data: exitData } = useQuery({
    queryKey: ['exit-requests'],
    queryFn: () => api.get('/entry-exit/exit', { params: { status: 'PENDING' } }).then((r) => r.data.data),
    refetchInterval: 10000,
  })

  const approveEntry = useMutation({
    mutationFn: (id: string) => api.post(`/entry-exit/entry/${id}/approve`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['entry-requests'] }),
  })

  const rejectEntry = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/entry-exit/entry/${id}/reject`, { reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['entry-requests'] }),
  })

  const approveExit = useMutation({
    mutationFn: (id: string) => api.post(`/entry-exit/exit/${id}/approve`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exit-requests'] }),
  })

  const rejectExit = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/entry-exit/exit/${id}/reject`, { reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exit-requests'] }),
  })

  const requests = tab === 'entry' ? entryData?.records : exitData?.records
  const pendingCount = (entryData?.records?.length || 0) + (exitData?.records?.length || 0)

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold text-foreground">Pending Requests</h3>
        {pendingCount > 0 && (
          <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{pendingCount}</span>
        )}
      </div>

      <div className="flex border-b border-border text-sm">
        {(['entry', 'exit'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'flex-1 py-2.5 font-medium transition-colors',
              tab === t ? 'text-blue-600 border-b-2 border-blue-600' : 'text-muted-foreground',
            )}
          >
            {t === 'entry' ? 'Entry' : 'Exit'} ({t === 'entry' ? entryData?.records?.length || 0 : exitData?.records?.length || 0})
          </button>
        ))}
      </div>

      <div className="divide-y divide-border max-h-80 overflow-y-auto">
        {!requests?.length ? (
          <div className="py-10 text-center text-muted-foreground text-sm">No pending {tab} requests</div>
        ) : (
          requests.map((r: any) => (
            <div key={r.id} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-foreground text-sm truncate">
                  {r.user?.firstName} {r.user?.lastName}
                </p>
                <p className="text-xs text-muted-foreground">{r.user?.employeeId} • {r.user?.department?.name}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(r.requestedAt)}</p>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button
                  onClick={() => tab === 'entry' ? approveEntry.mutate(r.id) : approveExit.mutate(r.id)}
                  className="w-8 h-8 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-lg flex items-center justify-center hover:bg-green-200 transition-colors"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const reason = prompt('Rejection reason:') || 'Rejected'
                    if (tab === 'entry') rejectEntry.mutate({ id: r.id, reason })
                    else rejectExit.mutate({ id: r.id, reason })
                  }}
                  className="w-8 h-8 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg flex items-center justify-center hover:bg-red-200 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export default function EntryExitPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'HR_MANAGER'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Entry / Exit Control</h1>
        <p className="text-sm text-muted-foreground">Manage office entry and exit requests</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <EmployeeEntryExitCard />
        {isAdmin && <AdminRequestsPanel />}
      </div>
    </div>
  )
}
