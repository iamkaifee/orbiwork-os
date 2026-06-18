'use client'
import { useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import Cookies from 'js-cookie'

let socket: Socket | null = null

export function useSocket() {
  const socketRef = useRef<Socket | null>(null)

  useEffect(() => {
    const token = Cookies.get('accessToken')
    if (!token) return

    if (!socket) {
      socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000', {
        auth: { token },
        transports: ['websocket'],
      })
    }
    socketRef.current = socket

    return () => {
      // keep socket alive across route changes
    }
  }, [])

  return socketRef.current
}
