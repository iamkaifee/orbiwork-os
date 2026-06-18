'use client'
import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Loader2, Mail, Phone, Calendar, Building2,
  User, Briefcase, Edit2, Save, X, CheckCircle, AlertCircle,
} from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { toast } from '@/components/ui/Toast'
import { cn, formatDate, getInitials, getRoleBadgeColor, getStatusColor } from '@/lib/utils'
import api from '@/lib/api'

export default function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { user: me } = useAuthStore()
  const qc = useQueryClient()
  const isAdmin = me?.role !== 'EMPLOYEE'
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<any>(null)

  const { data: empData, isLoading } = useQuery({
    queryKey: ['employee', id],
    queryFn: async () => {
      const r = await api.get(`/users/${id}`)
      const u = r.data.data
      setForm({
        firstName: u.firstName,
        lastName: u.lastName,
        phone: u.phone || '',
        departmentId: u.departmentId || '',
        designationId: u.designationId || '',
        status: u.status,
        role: u.role,
      })
      return r.data
    },
  })

  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get('/users/departments').then((r) => r.data),
    enabled: editing && isAdmin,
  })

  const updateMutation = useMutation({
    mutationFn: (dto: any) => api.put(`/users/${id}`, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employee', id] })
      qc.invalidateQueries({ queryKey: ['employees'] })
      setEditing(false)
      toast.success('Employee updated')
    },
    onError: (e: any) => toast.error('Update failed', e?.response?.data?.message),
  })

  const { data: attendanceData } = useQuery({
    queryKey: ['employee-attendance', id],
    queryFn: () => api.get('/attendance', { params: { userId: id, limit: 10 } }).then((r) => r.data),
  })

  if (isLoading) return (
    <div className="flex items-center justify-center h-60">
      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
    </div>
  )

  const emp = empData?.data
  if (!emp) return null

  const departments = depts?.data || []
  const selectedDept = departments.find((d: any) => d.id === form?.departmentId)

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()} className="w-9 h-9 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Employee Profile</h1>
          <p className="text-sm text-muted-foreground">View and manage employee details</p>
        </div>
      </div>

      {/* Profile Card */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-blue-600 to-blue-700" />
        <div className="px-6 pb-6">
          <div className="flex items-end justify-between -mt-10 mb-4">
            <div className="w-20 h-20 rounded-2xl border-4 border-card bg-blue-600 flex items-center justify-center text-white font-bold text-2xl shadow-lg">
              {getInitials(emp.firstName, emp.lastName)}
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2">
                {editing ? (
                  <>
                    <button onClick={() => setEditing(false)} className="w-9 h-9 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground">
                      <X className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => updateMutation.mutate(form)}
                      disabled={updateMutation.isPending}
                      className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-medium"
                    >
                      {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setEditing(true)}
                    className="flex items-center gap-2 border border-border text-foreground px-4 py-2 rounded-xl text-sm font-medium hover:bg-muted"
                  >
                    <Edit2 className="w-4 h-4" />Edit
                  </button>
                )}
              </div>
            )}
          </div>

          {editing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1 block">First Name</label>
                <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1 block">Last Name</label>
                <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1 block">Phone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1 block">Department</label>
                <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value, designationId: '' })}
                  className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">Select department</option>
                  {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1 block">Designation</label>
                <select value={form.designationId} onChange={(e) => setForm({ ...form, designationId: e.target.value })}
                  className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">Select designation</option>
                  {selectedDept?.designations?.map((dg: any) => <option key={dg.id} value={dg.id}>{dg.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1 block">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="ON_LEAVE">On Leave</option>
                </select>
              </div>
            </div>
          ) : (
            <div>
              <h2 className="text-xl font-bold text-foreground">{emp.firstName} {emp.lastName}</h2>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className={cn('text-xs px-2 py-0.5 rounded font-medium', getRoleBadgeColor(emp.role))}>
                  {emp.role?.replace('_', ' ')}
                </span>
                <span className={cn('text-xs px-2 py-0.5 rounded font-medium', getStatusColor(emp.status))}>
                  {emp.status?.replace('_', ' ')}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Details */}
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <h3 className="font-semibold text-foreground">Contact & Info</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="text-foreground">{emp.email}</span>
            </div>
            {emp.phone && (
              <div className="flex items-center gap-3 text-sm">
                <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-foreground">{emp.phone}</span>
              </div>
            )}
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="text-foreground">Joined {formatDate(emp.createdAt)}</span>
            </div>
            {emp.department && (
              <div className="flex items-center gap-3 text-sm">
                <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-foreground">{emp.department.name}</span>
              </div>
            )}
            {emp.designation && (
              <div className="flex items-center gap-3 text-sm">
                <Briefcase className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-foreground">{emp.designation.name}</span>
              </div>
            )}
          </div>
        </div>

        {/* Recent Attendance */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-semibold text-foreground mb-4">Recent Attendance</h3>
          <div className="space-y-2">
            {attendanceData?.data?.attendance?.slice(0, 7).map((a: any) => (
              <div key={a.id} className="flex items-center justify-between text-sm py-1.5 border-b border-border last:border-0">
                <span className="text-muted-foreground">{formatDate(a.date)}</span>
                <div className="flex items-center gap-2">
                  {a.status === 'PRESENT' ? (
                    <CheckCircle className="w-3.5 h-3.5 text-green-500" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                  )}
                  <span className={cn('text-xs font-medium',
                    a.status === 'PRESENT' ? 'text-green-600' : a.status === 'ABSENT' ? 'text-red-600' : 'text-yellow-600'
                  )}>
                    {a.status}{a.isLate ? ' (Late)' : ''}
                  </span>
                </div>
              </div>
            ))}
            {!attendanceData?.data?.attendance?.length && (
              <p className="text-sm text-muted-foreground py-4 text-center">No attendance records</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
