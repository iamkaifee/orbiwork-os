import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import Cookies from 'js-cookie'
import type { User } from '@/types'

interface AuthState {
  user: Pick<User, 'id' | 'email' | 'firstName' | 'lastName' | 'role' | 'employeeId'> | null
  isAuthenticated: boolean
  setAuth: (user: AuthState['user'], accessToken: string, refreshToken: string) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      setAuth: (user, accessToken, refreshToken) => {
        Cookies.set('accessToken', accessToken, { expires: 1 / 96, secure: true, sameSite: 'strict' })
        Cookies.set('refreshToken', refreshToken, { expires: 7, secure: true, sameSite: 'strict' })
        Cookies.set('userId', user?.id || '', { expires: 7 })
        set({ user, isAuthenticated: true })
      },
      clearAuth: () => {
        Cookies.remove('accessToken')
        Cookies.remove('refreshToken')
        Cookies.remove('userId')
        set({ user: null, isAuthenticated: false })
      },
    }),
    {
      name: 'orbiwork-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    },
  ),
)
