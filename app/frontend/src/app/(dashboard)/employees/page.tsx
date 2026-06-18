'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Plus, Search, Users, Loader2 } from 'lucide-react'
import api from '@/lib/api'
import { cn, formatDate, getStatusColor, getRoleBadgeColor, getInitials } from '@/lib/utils'
import type { User } from '@/types'

export default function EmployeesPage() {
  const qc = useQueryClient()
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', phone: '', password: '',
    role: 'EMPLOYEE', departmentId: '', designationId: '',
  })

  const { data, isLoading } = useQuery({
    queryKey: ['employees', search, page],
    queryFn: () => api.get('/users', { params: { search, page, limit: 15 } }).then((r) => r.data.data),
  })

  const { data: deptData } = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get('/users/departments').then((r) => r.data.data),
  })

  const createUser = useMutation({
    mutationFn: (dto: any) => api.post('/users', dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      setShowCreate(false)
      setForm({ firstName: '', lastName: '', email: '', phone: '', password: '', role: 'EMPLOYEE', departmentId: '', designationId: '' })
    },
  })

  const selectedDept = deptData?.find((d: any) => d.id === form.departmentId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Employees</h1>
          <p className="text-sm text-muted-foreground">{data?.meta?.total || 0} total employees</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Employee
        </button>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-card border border-border rounded-2xl p-6 w-full max-w-lg space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h2 className="text-lg font-semibold text-foreground">Add Employee</h2>
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="First name *" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500" />
              <input placeholder="Last name *" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500" />
            </div>
            <input placeholder="Email *" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500" />
            <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500" />
            <input placeholder="Password (min 8 chars) *" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500">
              <option value="EMPLOYEE">Employee</option>
              <option value="HR_MANAGER">HR Manager</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
            <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value, designationId: '' })}
              className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500">
              <option value="">Select Department</option>
              {deptData?.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            {selectedDept?.designations?.length > 0 && (
              <select value={form.designationId} onChange={(e) => setForm({ ...form, designationId: e.target.value })}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-blue-500">
                <option value="">Select Designation</option>
                {selectedDept.designations.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            )}
            <div className="flex gap-3">
              <button onClick={() => setShowCreate(false)} className="flex-1 border border-border text-foreground py-2.5 rounded-xl hover:bg-muted text-sm">Cancel</button>
              <button
                onClick={() => createUser.mutate(form)}
                disabled={!form.firstName || !form.lastName || !form.email || !form.password || createUser.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2"
              >
                {createUser.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Add Employee
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2 bg-muted rounded-xl px-3 py-2 w-72">
            <Search className="w-4 h-4 text-muted-foreground" />
            <input
              placeholder="Search employees..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none flex-1"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Employee</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Department</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Role</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Joined</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array(5).fill(0).map((_, i) => (
                    <tr key={i} className="border-b border-border">
                      {Array(5).fill(0).map((_, j) => (
                        <td key={j} className="px-4 py-3"><div className="h-4 bg-muted rounded animate-pulse" /></td>
                      ))}
                    </tr>
                  ))
                : data?.users?.map((emp: User) => (
                    <tr key={emp.id} onClick={() => router.push(`/employees/${emp.id}`)} className="border-b border-border hover:bg-muted/30 transition-colors cursor-pointer">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                            {getInitials(emp.firstName, emp.lastName)}
                          </div>
                          <div>
                            <p className="font-medium text-foreground">{emp.firstName} {emp.lastName}</p>
                            <p className="text-xs text-muted-foreground">{emp.employeeId} • {emp.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-foreground">{emp.department?.name || '—'}</p>
                        <p className="text-xs text-muted-foreground">{emp.designation?.name || ''}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('text-xs px-2 py-0.5 rounded font-medium', getRoleBadgeColor(emp.role))}>
                          {emp.role.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{emp.joinedAt ? formatDate(emp.joinedAt) : '—'}</td>
                      <td className="px-4 py-3">
                        <span className={cn('px-2 py-1 rounded-md text-xs font-medium', getStatusColor(emp.status))}>
                          {emp.status}
                        </span>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        {data?.meta && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm">
            <span className="text-muted-foreground">Showing {data.users?.length} of {data.meta.total}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1.5 rounded-lg border border-border hover:bg-muted disabled:opacity-40 text-foreground">Prev</button>
              <span className="px-3 py-1.5 text-muted-foreground">{page} / {data.meta.totalPages}</span>
              <button onClick={() => setPage((p) => p + 1)} disabled={page >= data.meta.totalPages}
                className="px-3 py-1.5 rounded-lg border border-border hover:bg-muted disabled:opacity-40 text-foreground">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
