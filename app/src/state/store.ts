import { useSyncExternalStore } from 'react'
import type { PlayerId } from '../config'

export type Phase = 'login' | 'world'
export type NetState = 'idle' | 'connecting' | 'online' | 'offline'
export type BuildMode = 'build' | 'break'

export interface ChatMessage {
  id: string
  from: PlayerId
  text: string
  ts: number
}

export interface AppState {
  phase: Phase
  me: PlayerId | null
  net: NetState
  peerOnline: boolean
  peerName: string
  peerId: PlayerId | null
  chat: ChatMessage[]
  bubble: { from: PlayerId; text: string; until: number } | null
  typing: boolean
  mode: BuildMode
  block: number
  chatOpen: boolean
  settingsOpen: boolean
  quality: 'high' | 'light'
  sound: boolean
  sens: number
  toast: string | null
  version: number
  onlineCount: number
}

const initial: AppState = {
  phase: 'login',
  me: null,
  net: 'idle',
  peerOnline: false,
  peerName: '',
  peerId: null,
  chat: [],
  bubble: null,
  typing: false,
  mode: 'build',
  block: 1,
  chatOpen: false,
  settingsOpen: false,
  quality: 'high',
  sound: true,
  sens: 1,
  toast: null,
  version: 0,
  onlineCount: 1,
}

type Listener = () => void

class Store {
  private state: AppState = { ...initial }
  private listeners = new Set<Listener>()

  subscribe = (fn: Listener) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getSnapshot = () => this.state

  set(patch: Partial<AppState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((l) => l())
  }

  get() {
    return this.state
  }

  addChat(m: ChatMessage) {
    const chat = [...this.state.chat, m].slice(-60)
    this.set({ chat })
  }

  bumpWorld() {
    this.set({ version: this.state.version + 1 })
  }
}

export const store = new Store()

export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => sel(store.getSnapshot()), () => sel(store.getSnapshot()))
}
