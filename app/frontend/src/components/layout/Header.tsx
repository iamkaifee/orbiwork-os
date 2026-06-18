'use client'
import { useState, useRef, useEffect } from 'react'
import { useTheme } from 'next-themes'
import { Bell, Sun, Moon, Search, CheckCheck, X } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/store/auth.store'
import { useNotificationsStore } from '@/store/notifications.store'
import { MobileSidebar } from './Sidebar'
import { cn, getInitials, getRoleBadgeColor } from '@/lib/utils'
import api from '@/lib/api'

const notificationIcon: Record<string, string> = {
  ENTRY_REQUEST: '🚪', ENTRY_APPROVED: '✅', ENTRY_REJECTED: '❌',
  EXIT_REQUEST: '🚶', EXIT_APPROVED: '✅', EXIT_REJECTED: '❌',
  TASK_ASSIGNED: '📋', TASK_UPDATED: '🔄',
  LEAVE_REQUEST: '📅', LEAVE_APPROVED: '✅', LEAVE_REJECTED: '❌',
  NOTICE: '📢', SYSTEM: '⚙️',
}

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export function Header() {
  const { theme, setTheme } = useTheme()
  const { user } = useAuthStore()
  const { notifications, unreadCount, markRead, markAllRead } = useNotificationsStore()
  const [showNotifications, setShowNotifications] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const qc = useQueryClient()

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.post(`/dashboard/notifications/${id}/read`),
    onSuccess: (_, id) => markRead(id),
  })

  const markAllMutation = useMutation({
    mutationFn: () => api.post('/dashboard/notifications/read-all'),
    onSuccess: () => markAllRead(),
  })

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const roleLabel: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    HR_MANAGER: 'HR Manager',
    EMPLOYEE: 'Employee',
  }

  return (
    <header className="h-16 border-b border-border bg-card flex items-center justify-between px-6 flex-shrink-0">
      {/* Mobile menu + Search */}
      <div className="flex items-center gap-2">
        <MobileSidebar />
      <div className="flex items-center gap-2 bg-muted rounded-xl px-3 py-2 w-48 sm:w-72">
        <Search className="w-4 h-4 text-muted-foreground" />
        <input
          placeholder="Search..."
          className="bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none flex-1"
        />
      </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Theme toggle */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="w-9 h-9 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-9 h-9 rounded-lg hover:bg-muted flex items-center justify-center relative text-muted-foreground hover:text-foreground transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-red-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center px-0.5">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <AnimatePresence>
            {showNotifications && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full mt-2 w-80 bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden"
              >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                  <div>
                    <p className="font-semibold text-foreground text-sm">Notifications</p>
                    {unreadCount > 0 && (
                      <p className="text-xs text-muted-foreground">{unreadCount} unread</p>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={() => markAllMutation.mutate()}
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                {/* List */}
                <div className="max-h-[360px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="py-10 text-center">
                      <Bell className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-40" />
                      <p className="text-sm text-muted-foreground">No notifications</p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => !n.isRead && markReadMutation.mutate(n.id)}
                        className={cn(
                          'flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-muted/50 transition-colors border-b border-border last:border-0',
                          !n.isRead && 'bg-blue-50/50 dark:bg-blue-950/20',
                        )}
                      >
                        <span className="text-lg flex-shrink-0 mt-0.5">
                          {notificationIcon[n.type] || '🔔'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className={cn('text-sm leading-tight', !n.isRead ? 'font-medium text-foreground' : 'text-foreground')}>
                            {n.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-xs text-muted-foreground/60 mt-1">{timeAgo(n.createdAt)}</p>
                        </div>
                        {!n.isRead && (
                          <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-1.5" />
                        )}
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* User */}
        <div className="flex items-center gap-2 ml-2 pl-2 border-l border-border">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white text-xs font-bold">
            {user ? getInitials(user.firstName, user.lastName) : '?'}
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-medium text-foreground leading-tight">
              {user?.firstName} {user?.lastName}
            </p>
            <span className={cn('text-xs px-1.5 py-0.5 rounded font-medium', getRoleBadgeColor(user?.role || ''))}>
              {roleLabel[user?.role || ''] || user?.role}
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
