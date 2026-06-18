'use client'
import { useEffect } from 'react'
import Cookies from 'js-cookie'
import { useQueryClient } from '@tanstack/react-query'
import { getSocket, disconnectSocket } from '@/lib/socket'
import { useAuthStore } from '@/store/auth.store'
import { useNotificationsStore } from '@/store/notifications.store'
import { toast } from '@/components/ui/Toast'
import api from '@/lib/api'

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  const { setNotifications, addNotification } = useNotificationsStore()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!isAuthenticated) return

    const token = Cookies.get('accessToken')
    if (!token) return

    // Load initial notifications
    api.get('/dashboard/notifications').then((r) => {
      setNotifications(r.data.data || [])
    }).catch(() => {})

    const socket = getSocket(token)

    // New notification received
    socket.on('notification', (notification: any) => {
      addNotification(notification)
      toast.info(notification.title, notification.message)
    })

    // Real-time dashboard updates
    socket.on('dashboard:update', () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      queryClient.invalidateQueries({ queryKey: ['attendance-today'] })
      queryClient.invalidateQueries({ queryKey: ['entry-requests'] })
      queryClient.invalidateQueries({ queryKey: ['exit-requests'] })
    })

    // Entry/exit request updates
    socket.on('entry-exit:update', () => {
      queryClient.invalidateQueries({ queryKey: ['entry-requests'] })
      queryClient.invalidateQueries({ queryKey: ['exit-requests'] })
      queryClient.invalidateQueries({ queryKey: ['my-requests'] })
    })

    return () => {
      socket.off('notification')
      socket.off('dashboard:update')
      socket.off('entry-exit:update')
    }
  }, [isAuthenticated])

  // Disconnect on logout
  useEffect(() => {
    if (!isAuthenticated) disconnectSocket()
  }, [isAuthenticated])

  return <>{children}</>
}
