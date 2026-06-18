'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { FileText, Download } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import api from '@/lib/api'

type ReportType = 'attendance' | 'leaves' | 'employees' | 'tasks'

export default function ReportsPage() {
  const [type, setType] = useState<ReportType>('attendance')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['report', type, startDate, endDate],
    queryFn: () => api.get(`/reports/${type}`, { params: { startDate, endDate } }).then((r) => r.data.data),
    enabled: false,
  })

  const handleExport = async (format: 'csv' | 'excel' | 'pdf') => {
    const mimeMap = {
      csv: 'text/csv',
      excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pdf: 'application/pdf',
    }
    const extMap = { csv: 'csv', excel: 'xlsx', pdf: 'pdf' }

    const response = await api.get(`/reports/export/${format}`, {
      params: { type, startDate, endDate },
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(new Blob([response.data], { type: mimeMap[format] }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${type}_report.${extMap[format]}`
    link.click()
    window.URL.revokeObjectURL(url)
  }

  const REPORT_TYPES: { key: ReportType; label: string }[] = [
    { key: 'attendance', label: 'Attendance' },
    { key: 'leaves', label: 'Leaves' },
    { key: 'employees', label: 'Employees' },
    { key: 'tasks', label: 'Tasks' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Reports</h1>
        <p className="text-sm text-muted-foreground">Generate and export detailed reports</p>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap gap-3">
          {REPORT_TYPES.map((t) => (
            <button
              key={t.key}
              onClick={() => setType(t.key)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                type === t.key ? 'bg-blue-600 text-white' : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label} Report
            </button>
          ))}
        </div>

        {(type === 'attendance' || type === 'leaves') && (
          <div className="flex flex-wrap gap-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)}
                className="bg-muted border border-border rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)}
                className="bg-muted border border-border rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:border-blue-500" />
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={() => refetch()}
            disabled={isLoading}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors"
          >
            <FileText className="w-4 h-4" />
            {isLoading ? 'Generating...' : 'Generate Report'}
          </button>
          {data && (
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => handleExport('csv')}
                className="border border-border text-foreground px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 hover:bg-muted transition-colors"
              >
                <Download className="w-4 h-4" />
                CSV
              </button>
              <button
                onClick={() => handleExport('excel')}
                className="border border-green-500 text-green-600 dark:text-green-400 px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
              >
                <Download className="w-4 h-4" />
                Excel
              </button>
              {(type === 'attendance' || type === 'employees') && (
                <button
                  onClick={() => handleExport('pdf')}
                  className="border border-red-400 text-red-600 dark:text-red-400 px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  PDF
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {data && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          {/* Summary Cards */}
          {data.summary && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(data.summary).filter(([k]) => typeof data.summary[k] === 'number').map(([key, value]) => (
                <div key={key} className="bg-card border border-border rounded-2xl p-4">
                  <p className="text-2xl font-bold text-foreground">{String(value)}</p>
                  <p className="text-sm text-muted-foreground capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</p>
                </div>
              ))}
            </div>
          )}

          {/* Chart for attendance */}
          {type === 'attendance' && data.records?.length > 0 && (
            <div className="bg-card border border-border rounded-2xl p-5">
              <h3 className="font-semibold text-foreground mb-4">Working Hours by Employee</h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={
                  Object.values(
                    data.records.reduce((acc: any, r: any) => {
                      const key = r.user?.employeeId
                      if (!acc[key]) acc[key] = { name: `${r.user?.firstName} ${r.user?.lastName}`, hours: 0, days: 0 }
                      acc[key].hours += r.workingHours || 0
                      acc[key].days++
                      return acc
                    }, {})
                  )
                }>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }} />
                  <Bar dataKey="hours" fill="#3b82f6" name="Working Hours" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Table */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h3 className="font-semibold text-foreground">Records ({data.records?.length || data.employees?.length || data.leaves?.length || data.tasks?.length || 0})</h3>
            </div>
            <div className="overflow-x-auto max-h-96">
              <pre className="p-4 text-xs text-muted-foreground overflow-auto">
                {JSON.stringify(data.records || data.employees || data.leaves || data.tasks, null, 2)}
              </pre>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  )
}
