'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Users, Clock, DoorOpen,
  CheckSquare, Calendar, Bell, FileText, ClipboardList,
  Building2, LogOut, Settings, Menu, X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store/auth.store'

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: ['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE'] },
  { href: '/employees', icon: Users, label: 'Employees', roles: ['SUPER_ADMIN', 'HR_MANAGER'] },
  { href: '/departments', icon: Building2, label: 'Departments', roles: ['SUPER_ADMIN', 'HR_MANAGER'] },
  { href: '/attendance', icon: Clock, label: 'Attendance', roles: ['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE'] },
  { href: '/entry-exit', icon: DoorOpen, label: 'Entry / Exit', roles: ['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE'] },
  { href: '/tasks', icon: CheckSquare, label: 'Tasks', roles: ['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE'] },
  { href: '/leaves', icon: Calendar, label: 'Leaves', roles: ['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE'] },
  { href: '/notices', icon: Bell, label: 'Notice Board', roles: ['SUPER_ADMIN', 'HR_MANAGER', 'EMPLOYEE'] },
  { href: '/reports', icon: FileText, label: 'Reports', roles: ['SUPER_ADMIN', 'HR_MANAGER'] },
  { href: '/audit-logs', icon: ClipboardList, label: 'Audit Logs', roles: ['SUPER_ADMIN'] },
]

function NavContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname()
  const { user, clearAuth } = useAuthStore()
  const filtered = navItems.filter((item) => item.roles.includes(user?.role || ''))

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center justify-between p-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center flex-shrink-0">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-sidebar-foreground text-sm leading-tight">ORBIWORK OS</p>
            <p className="text-xs text-sidebar-foreground/50">Office Management</p>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-sidebar-foreground/50 hover:text-sidebar-foreground lg:hidden">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto scrollbar-hide p-3 space-y-0.5">
        {filtered.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150',
                isActive
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground',
              )}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* User */}
      <div className="p-3 border-t border-sidebar-border space-y-0.5">
        <Link href="/settings" onClick={onClose}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-all">
          <Settings className="w-4 h-4" />Settings
        </Link>
        <button onClick={clearAuth}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-400 hover:bg-red-500/10 transition-all">
          <LogOut className="w-4 h-4" />Logout
        </button>
        <div className="px-3 py-2 mt-1">
          <p className="text-xs font-medium text-sidebar-foreground truncate">{user?.firstName} {user?.lastName}</p>
          <p className="text-xs text-sidebar-foreground/40 truncate">{user?.email}</p>
        </div>
      </div>
    </div>
  )
}

export function Sidebar() {
  return (
    <aside className="hidden lg:flex w-64 flex-shrink-0 bg-sidebar border-r border-sidebar-border flex-col h-full">
      <NavContent />
    </aside>
  )
}

export function MobileSidebar() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button onClick={() => setOpen(true)} className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg hover:bg-muted text-muted-foreground">
        <Menu className="w-5 h-5" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed left-0 top-0 bottom-0 w-64 bg-sidebar border-r border-sidebar-border z-50 lg:hidden"
            >
              <NavContent onClose={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
