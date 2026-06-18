export type Role = 'SUPER_ADMIN' | 'HR_MANAGER' | 'EMPLOYEE'
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE'
export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'USED'
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE' | 'CANCELLED'
export type LeaveType = 'SICK' | 'CASUAL' | 'EMERGENCY' | 'ANNUAL'
export type NotificationType =
  | 'ENTRY_REQUEST' | 'ENTRY_APPROVED' | 'ENTRY_REJECTED'
  | 'EXIT_REQUEST' | 'EXIT_APPROVED' | 'EXIT_REJECTED'
  | 'TASK_ASSIGNED' | 'TASK_UPDATED'
  | 'LEAVE_REQUEST' | 'LEAVE_APPROVED' | 'LEAVE_REJECTED'
  | 'NOTICE' | 'SYSTEM'

export interface Department {
  id: string
  name: string
  description?: string
}

export interface Designation {
  id: string
  name: string
  departmentId: string
}

export interface User {
  id: string
  email: string
  phone?: string
  firstName: string
  lastName: string
  avatar?: string
  role: Role
  status: UserStatus
  employeeId?: string
  joinedAt?: string
  createdAt: string
  department?: Department
  designation?: Designation
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  user: Pick<User, 'id' | 'email' | 'firstName' | 'lastName' | 'role' | 'employeeId'>
}

export interface Attendance {
  id: string
  userId: string
  date: string
  checkIn?: string
  checkOut?: string
  status: AttendanceStatus
  workingHours?: number
  overtime?: number
  isLate: boolean
  lateMinutes?: number
  note?: string
}

export interface EntryRequest {
  id: string
  userId: string
  user?: User
  requestedAt: string
  accessCode?: string
  codeExpiresAt?: string
  status: RequestStatus
  approvedById?: string
  approvedBy?: User
  approvedAt?: string
  rejectedReason?: string
  usedAt?: string
  note?: string
}

export interface ExitRequest {
  id: string
  userId: string
  user?: User
  requestedAt: string
  status: RequestStatus
  approvedById?: string
  approvedBy?: User
  approvedAt?: string
  rejectedReason?: string
  reason?: string
}

export interface Task {
  id: string
  title: string
  description?: string
  priority: TaskPriority
  status: TaskStatus
  assignedToId?: string
  assignedTo?: User
  createdById: string
  createdBy?: User
  dueDate?: string
  completedAt?: string
  attachments: string[]
  createdAt: string
  updatedAt: string
}

export interface Leave {
  id: string
  userId: string
  user?: User
  type: LeaveType
  startDate: string
  endDate: string
  totalDays: number
  reason: string
  status: RequestStatus
  approvedById?: string
  approvedAt?: string
  rejectedReason?: string
}

export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  data?: Record<string, any>
  isRead: boolean
  readAt?: string
  createdAt: string
}

export interface ApiResponse<T> {
  success: boolean
  statusCode: number
  message: string
  data: T
  timestamp: string
}

export interface PaginatedData<T> {
  items: T[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface DashboardStats {
  totalEmployees: number
  presentToday: number
  absentToday: number
  lateToday: number
  pendingEntryRequests: number
  pendingExitRequests: number
  activeTasks: number
  pendingLeaves: number
}
