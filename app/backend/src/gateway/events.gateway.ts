import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets'
import { Server, Socket } from 'socket.io'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { Logger } from '@nestjs/common'

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/' })
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server

  private readonly logger = new Logger(EventsGateway.name)
  private userSocketMap = new Map<string, string[]>()

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token || client.handshake.headers?.authorization?.split(' ')[1]
      if (!token) { client.disconnect(); return }

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('jwt.secret'),
      })

      client.data.userId = payload.sub
      client.data.role = payload.role
      client.join(`user:${payload.sub}`)
      client.join(`role:${payload.role}`)

      const existing = this.userSocketMap.get(payload.sub) || []
      this.userSocketMap.set(payload.sub, [...existing, client.id])

      this.logger.log(`Client connected: ${client.id} (userId: ${payload.sub})`)
    } catch {
      client.disconnect()
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data?.userId
    if (userId) {
      const sockets = this.userSocketMap.get(userId) || []
      this.userSocketMap.set(userId, sockets.filter((id) => id !== client.id))
    }
    this.logger.log(`Client disconnected: ${client.id}`)
  }

  @SubscribeMessage('join-room')
  handleJoinRoom(@ConnectedSocket() client: Socket, @MessageBody() room: string) {
    client.join(room)
  }

  emitToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data)
  }

  emitToRole(role: string, event: string, data: any) {
    this.server.to(`role:${role}`).emit(event, data)
  }

  emitToAll(event: string, data: any) {
    this.server.emit(event, data)
  }

  emitDashboardUpdate(data: any) {
    this.server.to('role:SUPER_ADMIN').to('role:HR_MANAGER').emit('dashboard:update', data)
  }

  emitNotification(userId: string, notification: any) {
    this.server.to(`user:${userId}`).emit('notification', notification)
  }
}
