'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Building2, Plus, Pencil, Trash2, Loader2, Users, ChevronDown, ChevronRight } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { toast } from '@/components/ui/Toast'
import api from '@/lib/api'

export default function DepartmentsPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const isAdmin = user?.role !== 'EMPLOYEE'

  const [expandedDept, setExpandedDept] = useState<string | null>(null)
  const [showDeptModal, setShowDeptModal] = useState(false)
  const [showDesigModal, setShowDesigModal] = useState<string | null>(null)
  const [editDept, setEditDept] = useState<any>(null)
  const [editDesig, setEditDesig] = useState<any>(null)
  const [deptName, setDeptName] = useState('')
  const [desigName, setDesigName] = useState('')

  const { data: departments, isLoading } = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get('/users/departments').then((r) => r.data),
  })

  const createDept = useMutation({
    mutationFn: (dto: any) => api.post('/users/departments', dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] })
      setShowDeptModal(false)
      setDeptName('')
      toast.success('Department created')
    },
    onError: (e: any) => toast.error('Failed', e?.response?.data?.message),
  })

  const updateDept = useMutation({
    mutationFn: (dto: any) => api.patch(`/users/departments/${dto.id}`, { name: dto.name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] })
      setEditDept(null)
      toast.success('Department updated')
    },
    onError: (e: any) => toast.error('Failed', e?.response?.data?.message),
  })

  const deleteDept = useMutation({
    mutationFn: (id: string) => api.delete(`/users/departments/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] })
      toast.success('Department deleted')
    },
    onError: (e: any) => toast.error('Cannot delete', e?.response?.data?.message),
  })

  const createDesig = useMutation({
    mutationFn: (dto: any) => api.post('/users/designations', dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] })
      setShowDesigModal(null)
      setDesigName('')
      toast.success('Designation added')
    },
    onError: (e: any) => toast.error('Failed', e?.response?.data?.message),
  })

  const updateDesig = useMutation({
    mutationFn: (dto: any) => api.patch(`/users/designations/${dto.id}`, { name: dto.name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] })
      setEditDesig(null)
      toast.success('Designation updated')
    },
    onError: (e: any) => toast.error('Failed', e?.response?.data?.message),
  })

  const deleteDesig = useMutation({
    mutationFn: (id: string) => api.delete(`/users/designations/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] })
      toast.success('Designation removed')
    },
    onError: (e: any) => toast.error('Cannot delete', e?.response?.data?.message),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Departments</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage departments and designations</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => { setEditDept(null); setDeptName(''); setShowDeptModal(true) }}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />New Department
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-60">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="space-y-3">
          {departments?.map((dept: any) => (
            <motion.div key={dept.id} layout className="bg-card border border-border rounded-2xl overflow-hidden">
              <div
                className="flex items-center gap-4 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setExpandedDept(expandedDept === dept.id ? null : dept.id)}
              >
                <div className="w-10 h-10 bg-blue-600/10 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  {editDept?.id === dept.id ? (
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <input
                        value={deptName}
                        onChange={(e) => setDeptName(e.target.value)}
                        className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background text-foreground outline-none focus:ring-2 focus:ring-blue-500"
                        autoFocus
                      />
                      <button
                        onClick={() => updateDept.mutate({ id: dept.id, name: deptName })}
                        disabled={!deptName || updateDept.isPending}
                        className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50"
                      >Save</button>
                      <button onClick={() => setEditDept(null)} className="text-muted-foreground text-sm">Cancel</button>
                    </div>
                  ) : (
                    <p className="font-semibold text-foreground">{dept.name}</p>
                  )}
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Users className="w-3 h-3" />
                    {dept._count?.users ?? 0} employees · {dept.designations?.length ?? 0} designations
                  </p>
                </div>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  {isAdmin && (
                    <>
                      <button
                        onClick={() => { setEditDept(dept); setDeptName(dept.name) }}
                        className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-blue-600"
                      ><Pencil className="w-4 h-4" /></button>
                      <button
                        onClick={() => {
                          if (confirm(`Delete "${dept.name}"?`)) deleteDept.mutate(dept.id)
                        }}
                        className="w-8 h-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center text-muted-foreground hover:text-red-500"
                      ><Trash2 className="w-4 h-4" /></button>
                    </>
                  )}
                  {expandedDept === dept.id ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                </div>
              </div>

              <AnimatePresence>
                {expandedDept === dept.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="border-t border-border overflow-hidden"
                  >
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Designations</p>
                        {isAdmin && (
                          <button
                            onClick={() => { setShowDesigModal(dept.id); setDesigName('') }}
                            className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1 font-medium"
                          >
                            <Plus className="w-3 h-3" />Add
                          </button>
                        )}
                      </div>

                      {dept.designations?.length === 0 ? (
                        <p className="text-sm text-muted-foreground py-2">No designations yet</p>
                      ) : (
                        dept.designations?.map((desig: any) => (
                          <div key={desig.id} className="flex items-center justify-between bg-muted/40 rounded-lg px-3 py-2">
                            {editDesig?.id === desig.id ? (
                              <div className="flex items-center gap-2 flex-1">
                                <input
                                  value={desigName}
                                  onChange={(e) => setDesigName(e.target.value)}
                                  className="border border-border rounded-lg px-2 py-1 text-sm bg-background text-foreground outline-none flex-1"
                                  autoFocus
                                />
                                <button onClick={() => updateDesig.mutate({ id: desig.id, name: desigName })} className="bg-blue-600 text-white px-2 py-1 rounded text-xs">Save</button>
                                <button onClick={() => setEditDesig(null)} className="text-xs text-muted-foreground">Cancel</button>
                              </div>
                            ) : (
                              <>
                                <span className="text-sm text-foreground">{desig.name}</span>
                                {isAdmin && (
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => { setEditDesig(desig); setDesigName(desig.name) }} className="w-7 h-7 rounded hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-blue-600">
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button onClick={() => deleteDesig.mutate(desig.id)} className="w-7 h-7 rounded hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center text-muted-foreground hover:text-red-500">
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        ))
                      )}

                      {/* Inline add designation */}
                      {showDesigModal === dept.id && (
                        <div className="flex items-center gap-2 mt-2">
                          <input
                            value={desigName}
                            onChange={(e) => setDesigName(e.target.value)}
                            placeholder="Designation name..."
                            className="border border-border rounded-lg px-3 py-1.5 text-sm bg-background text-foreground outline-none flex-1 focus:ring-2 focus:ring-blue-500"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && desigName) createDesig.mutate({ name: desigName, departmentId: dept.id })
                            }}
                            autoFocus
                          />
                          <button
                            onClick={() => createDesig.mutate({ name: desigName, departmentId: dept.id })}
                            disabled={!desigName || createDesig.isPending}
                            className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm disabled:opacity-50"
                          >
                            {createDesig.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add'}
                          </button>
                          <button onClick={() => setShowDesigModal(null)} className="text-sm text-muted-foreground">Cancel</button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      )}

      {/* Create Department Modal */}
      <AnimatePresence>
        {showDeptModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-card rounded-2xl border border-border p-6 w-full max-w-md shadow-xl"
            >
              <h2 className="font-bold text-foreground text-lg mb-4">New Department</h2>
              <input
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                placeholder="Department name"
                className="w-full border border-border rounded-xl px-4 py-2.5 text-sm bg-background text-foreground outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                onKeyDown={(e) => { if (e.key === 'Enter' && deptName) createDept.mutate({ name: deptName }) }}
                autoFocus
              />
              <div className="flex gap-3">
                <button onClick={() => setShowDeptModal(false)} className="flex-1 border border-border text-foreground py-2.5 rounded-xl text-sm">Cancel</button>
                <button
                  onClick={() => createDept.mutate({ name: deptName })}
                  disabled={!deptName || createDept.isPending}
                  className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {createDept.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
