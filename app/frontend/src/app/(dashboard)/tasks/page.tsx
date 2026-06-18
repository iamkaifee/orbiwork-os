'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Plus, CheckSquare, Clock, AlertCircle, Loader2, Paperclip } from 'lucide-react'
import api from '@/lib/api'
import { cn, formatDate, getStatusColor, getPriorityColor } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'
import { FileUpload } from '@/components/ui/FileUpload'
import type { Task } from '@/types'

const STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']
const statusLabel: Record<string, string> = {
  TODO: 'To Do', IN_PROGRESS: 'In Progress', IN_REVIEW: 'In Review', DONE: 'Done',
}

export default function TasksPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'HR_MANAGER'
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', priority: 'MEDIUM', assignedToId: '', dueDate: '', attachments: [] as string[] })

  const { data, isLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => api.get('/tasks', { params: { limit: 50 } }).then((r) => r.data.data),
  })

  const { data: usersData } = useQuery({
    queryKey: ['users-list'],
    queryFn: () => api.get('/users', { params: { limit: 100 } }).then((r) => r.data.data),
    enabled: isAdmin,
  })

  const createTask = useMutation({
    mutationFn: (dto: any) => api.post('/tasks', dto),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tasks'] }); setShowCreate(false); setForm({ title: '', description: '', priority: 'MEDIUM', assignedToId: '', dueDate: '', attachments: [] }) },
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.put(`/tasks/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  })

  const tasksByStatus = STATUSES.reduce((acc, s) => {
    acc[s] = data?.tasks?.filter((t: Task) => t.status === s) || []
    return acc
  }, {} as Record<string, Task[]>)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Tasks</h1>
          <p className="text-sm text-muted-foreground">Manage and track all tasks</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowCreate(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Task
          </button>
        )}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-card border border-border rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <h2 className="text-lg font-semibold text-foreground">Create Task</h2>
            <input
              placeholder="Task title *"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:border-blue-500"
            />
            <textarea
              placeholder="Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:border-blue-500 resize-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500"
              >
                {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500"
              />
            </div>
            <select
              value={form.assignedToId}
              onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
              className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500"
            >
              <option value="">Unassigned</option>
              {usersData?.users?.map((u: any) => (
                <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>
              ))}
            </select>
            <FileUpload
              onUpload={(urls) => setForm({ ...form, attachments: urls })}
              existingUrls={form.attachments}
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowCreate(false)}
                className="flex-1 border border-border text-foreground py-2.5 rounded-xl hover:bg-muted transition-colors text-sm"
              >Cancel</button>
              <button
                onClick={() => createTask.mutate(form)}
                disabled={!form.title || createTask.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {createTask.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Create
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {STATUSES.map((status) => (
          <div key={status} className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-medium text-foreground">{statusLabel[status]}</h3>
              <span className="bg-muted text-muted-foreground text-xs px-2 py-0.5 rounded-full">
                {tasksByStatus[status].length}
              </span>
            </div>
            <div className="space-y-2 min-h-24">
              {isLoading
                ? Array(2).fill(0).map((_, i) => (
                    <div key={i} className="bg-card border border-border rounded-xl p-4 animate-pulse h-24" />
                  ))
                : tasksByStatus[status].map((task) => (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="bg-card border border-border rounded-xl p-4 space-y-2 hover:shadow-sm transition-shadow"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-foreground leading-tight">{task.title}</p>
                        <span className={cn('text-xs px-1.5 py-0.5 rounded font-medium flex-shrink-0', getPriorityColor(task.priority))}>
                          {task.priority}
                        </span>
                      </div>
                      {task.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">{task.description}</p>
                      )}
                      {task.assignedTo && (
                        <p className="text-xs text-muted-foreground">
                          Assigned to: {task.assignedTo.firstName} {task.assignedTo.lastName}
                        </p>
                      )}
                      {task.dueDate && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          {formatDate(task.dueDate)}
                        </div>
                      )}
                      {task.attachments?.length > 0 && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Paperclip className="w-3 h-3" />
                          {task.attachments.length} file{task.attachments.length > 1 ? 's' : ''}
                        </div>
                      )}
                      {status !== 'DONE' && (
                        <select
                          value={task.status}
                          onChange={(e) => updateStatus.mutate({ id: task.id, status: e.target.value })}
                          className="w-full text-xs bg-muted border border-border rounded-lg px-2 py-1 text-foreground focus:outline-none"
                        >
                          {STATUSES.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
                        </select>
                      )}
                    </motion.div>
                  ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
