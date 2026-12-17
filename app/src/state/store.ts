import { useSyncExternalStore } from 'react'
import type { PlayerId } from '../config'
import { DEFAULT_HOTBAR } from '../game/blocks'

export type Phase = 'login' | 'world'
export type NetState = 'idle' | 'connecting' | 'online' | 'offline'

export interface ChatMessage {
  id: string
  from: PlayerId
  text: string
  ts: number
}

export const HOTBAR_SLOTS = 9
const HOTBAR_KEY = 'twinverse.hotbar.v1'

function loadHotbar(): number[] {
  const fallback = DEFAULT_HOTBAR.slice(0, HOTBAR_SLOTS)
  while (fallback.length < HOTBAR_SLOTS) fallback.push(DEFAULT_HOTBAR[0])
  try {
    const raw = localStorage.getItem(HOTBAR_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return fallback
    const out = fallback.slice()
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const v = Number(parsed[i])
      if (Number.isFinite(v) && v > 0) out[i] = v
    }
    return out
  } catch {
    return fallback
  }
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
  /** Nine block ids, Minecraft style. */
  hotbar: number[]
  /** Selected slot, 0..8. */
  slot: number
  /** The block a tap will place: hotbar[slot]. */
  block: number
  inventoryOpen: boolean
  chatOpen: boolean
  settingsOpen: boolean
  quality: 'high' | 'light'
  sound: boolean
  sens: number
  toast: string | null
  version: number
  onlineCount: number
}

const hotbar0 = loadHotbar()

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
  hotbar: hotbar0,
  slot: 0,
  block: hotbar0[0],
  inventoryOpen: false,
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

  /** Picks a bar slot and makes its block the one a tap places. */
  selectSlot(i: number) {
    const slot = Math.max(0, Math.min(HOTBAR_SLOTS - 1, i))
    this.set({ slot, block: this.state.hotbar[slot] })
  }

  /** Puts a block into the selected slot, the way Minecraft's inventory does. */
  assignBlock(id: number) {
    const hotbar = this.state.hotbar.slice()
    hotbar[this.state.slot] = id
    this.set({ hotbar, block: id })
    try {
      localStorage.setItem(HOTBAR_KEY, JSON.stringify(hotbar))
    } catch {
      /* storage blocked: the bar still works for this session */
    }
  }
}

export const store = new Store()
;(window as unknown as { __tvStore?: Store }).__tvStore = store

export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => sel(store.getSnapshot()), () => sel(store.getSnapshot()))
}
