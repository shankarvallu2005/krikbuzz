import type { Server as SocketIOServer } from 'socket.io';

export function emitToMatch(
  io: SocketIOServer,
  matchId: string,
  event: string,
  payload: unknown,
): void {
  io.to(`match:${matchId}`).emit(event, payload);
}
