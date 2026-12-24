/** The network of the harness, with a switch: tests need tunnels. */
import type { Fetch } from '../net/client.ts';
import type { Socket } from '../realtime/client.ts';

let off = false;
const sockets = new Set<WebSocket>();

export const airplane = {
  isOff: (): boolean => off,
  /** true = no network. Open lines break off, like in a real tunnel. */
  switch(on: boolean): void {
    off = on;
    if (on) for (const socket of sockets) socket.close();
  },
  fetch: ((url, init) => (off ? Promise.reject(new TypeError('Network request failed')) : fetch(url, init))) as Fetch &
    ((url: string) => Promise<Response>),
  socket(url: string): Socket {
    const socket = new WebSocket(off ? 'ws://127.0.0.1:9' : url);
    sockets.add(socket);
    socket.addEventListener('close', () => sockets.delete(socket));
    return socket as unknown as Socket;
  },
};
