/** One open line to one phone. */
import type { ServerMessage } from '@game/core';
import type { WebSocket } from 'ws';
import type { Topic } from './notices.ts';

/** A phone in a tunnel does not say goodbye. `ws` alone would wait half a minute for it. */
const GOODBYE_MS = 2_000;
/** Somebody who does not take what we send. A whole Cheer-Off has less than this. */
const MAX_WAITING_BYTES = 1_000_000;

/** Who is at the other end. */
export interface Speaker {
  sessionId: string;
  playerId: string;
  familyId: string;
}

export class Line {
  /** For counting. Says nothing about anybody. */
  readonly number: number;
  /** Shortened network address, for limits only. */
  readonly network: string;
  readonly openedAt: number;
  heardAt: number;
  /** Since when nobody has needed this line for a table. */
  idleSince: number;
  who: Speaker | null = null;
  /** true once the phone has heard `ready`. */
  signedIn = false;
  /** true once it has heard where it sits. That comes before everything else. */
  seated = false;
  /** Notices that go out later, each at its own time. */
  readonly later = new Map<Topic, number>();
  /** Messages are answered one after the other. */
  turn: Promise<void> = Promise.resolve();
  private over = false;
  private readonly socket: WebSocket;

  constructor(socket: WebSocket, at: { number: number; network: string; now: number }) {
    this.socket = socket;
    this.number = at.number;
    this.network = at.network;
    this.openedAt = this.heardAt = this.idleSince = at.now;
  }

  get open(): boolean {
    return !this.over && this.socket.readyState === this.socket.OPEN;
  }

  send(message: ServerMessage): void {
    if (!this.open) return;
    if (this.socket.bufferedAmount > MAX_WAITING_BYTES) this.cut();
    else this.socket.send(JSON.stringify(message));
  }

  /** 1000 replaced · 1001 come back, to this or another process · 1008 not allowed. */
  close(code: 1000 | 1001 | 1008): void {
    if (this.over) return;
    this.over = true;
    this.socket.close(code);
    setTimeout(() => this.socket.terminate(), GOODBYE_MS).unref();
  }

  /** Nobody is there any more: no goodbye. */
  cut(): void {
    this.over = true;
    this.socket.terminate();
  }
}
