import type { Server as SocketIOServer } from 'socket.io';
import type { BallHub } from './hub';

/** Lets the simulator publish events without depending on server bootstrap. */
export const socketRegistry: { hub?: BallHub; io?: SocketIOServer } = {};
