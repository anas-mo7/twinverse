import mqtt, { type MqttClient } from 'mqtt'
import { INVITE_CODE, PLAYERS, type PlayerId } from '../config'
import { store } from '../state/store'
import { world } from '../game/worldRuntime'

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
]

function roomName(): string {
  let h = 2166136261
  for (let i = 0; i < INVITE_CODE.length; i++) {
    h ^= INVITE_CODE.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return `twinverse/v1/${(h >>> 0).toString(36)}`
}

const ROOM = roomName()

export interface PeerState {
  x: number
  y: number
  z: number
  ry: number
  moving: boolean
  at: number
}

type Handler = (msg: any) => void

class Net {
  private client: MqttClient | null = null
  private brokerIndex = 0
  private reconnectTimer: number | null = null
  private me: PlayerId | null = null
  private id = Math.random().toString(36).slice(2, 10)
  private hb: number | null = null
  private peerSeen = 0
  private peerId = ''
  private started = false
  peer: PeerState | null = null
  onPeerState: ((s: PeerState) => void) | null = null
  onPeerChat: ((from: PlayerId, text: string, msgId: string) => void) | null = null
  onPeerTyping: ((on: boolean) => void) | null = null
  onPeerLeave: (() => void) | null = null

  start(me: PlayerId) {
    if (this.started) return
    this.started = true
    this.me = me
    this.connect()
    window.setInterval(() => this.checkPeer(), 2500)
  }

  private connect() {
    const url = BROKERS[this.brokerIndex % BROKERS.length]
    store.set({ net: 'connecting' })
    let settled = false
    const client = mqtt.connect(url, {
      clientId: `tv_${this.id}`,
      keepalive: 30,
      clean: true,
      reconnectPeriod: 0,
      connectTimeout: 7000,
      protocolVersion: 4,
    })
    this.client = client
    const failover = () => {
      settled = true
      try {
        client.end(true)
      } catch {
        /* already gone */
      }
      this.scheduleReconnect()
    }
    client.on('connect', () => {
      settled = true
      store.set({ net: 'online' })
      client.subscribe(`${ROOM}/#`)
      this.publish({ t: 'hi', id: this.id, p: this.me })
      this.publish({ t: 'want' })
      this.publishSnapshot()
      if (this.hb) window.clearInterval(this.hb)
      this.hb = window.setInterval(() => this.publish({ t: 'hb', id: this.id, p: this.me }), 4000)
    })
    client.on('message', (_topic, payload) => this.handle(payload.toString()))
    client.on('error', failover)
    client.on('close', () => {
      store.set({ net: 'connecting' })
      failover()
    })
  }

  /** Cycles the brokers forever, so a dropped phone connection heals itself. */
  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null
      this.brokerIndex++
      this.connect()
    }, 2200)
  }

  private handle(raw: string) {
    let msg: any
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    if (!msg || typeof msg !== 'object') return
    if (msg.id === this.id) return
    if (msg.p && msg.p === this.me) return
    switch (msg.t) {
      case 'hi':
        // A hello alone does not mean the other player is present; only live
        // gameplay messages do, so a stale socket can never fake presence.
        this.publish({ t: 'hb', id: this.id, p: this.me })
        break
      case 'hi2':
        this.markPeer(msg.id, msg.p)
        this.publish({ t: 'hb', id: this.id, p: this.me })
        this.publishSnapshot()
        break
      case 'hb':
        break
      case 'bye':
        if (msg.id === this.peerId) {
          this.peerSeen = 0
          this.peer = null
          store.set({ peerOnline: false })
          this.onPeerLeave?.()
        }
        break
      case 'st': {
        if (msg.p === this.me) break
        this.markPeer(msg.id, msg.p)
        const s: PeerState = { x: msg.x, y: msg.y, z: msg.z, ry: msg.ry, moving: !!msg.m, at: Date.now() }
        this.peer = s
        this.onPeerState?.(s)
        break
      }
      case 'chat':
        this.markPeer(msg.id)
        this.onPeerChat?.(msg.p as PlayerId, String(msg.text).slice(0, 240), String(msg.mid))
        break
      case 'typing':
        this.markPeer(msg.id)
        this.onPeerTyping?.(!!msg.on)
        break
      case 'edit':
        this.markPeer(msg.id)
        world.set(msg.x, msg.y, msg.z, msg.b, true)
        break
      case 'want':
        this.markPeer(msg.id)
        this.publishSnapshot()
        break
      case 'snap':
        this.markPeer(msg.id)
        if (Array.isArray(msg.e)) world.applySnapshot(msg.e)
        break
    }
  }

  private markPeer(id: string, player?: PlayerId) {
    // A message that does not name its player can never make someone "present".
    if (!player) return
    this.peerId = id
    this.peerSeen = Date.now()
    const patch: Record<string, unknown> = {}
    if (!store.get().peerOnline) patch.peerOnline = true
    if (player && player !== this.me) {
      patch.peerId = player
      patch.peerName = PLAYERS[player].name
    }
    if (Object.keys(patch).length) store.set(patch as any)
  }

  private checkPeer() {
    if (this.peerSeen && Date.now() - this.peerSeen > 14000) {
      this.peerSeen = 0
      this.peer = null
      store.set({ peerOnline: false })
      this.onPeerLeave?.()
    }
  }

  publishSnapshot() {
    const e = world.snapshot()
    if (e.length === 0) return
    this.publish({ t: 'snap', id: this.id, e: e.slice(0, 4000) })
  }

  publish(msg: Record<string, unknown>) {
    const c = this.client
    if (!c || !c.connected) return
    try {
      c.publish(`${ROOM}/m`, JSON.stringify(msg), { qos: 0 })
    } catch {
      /* dropped frame is fine */
    }
  }

  sendState(x: number, y: number, z: number, ry: number, moving: boolean) {
    this.publish({ t: 'st', id: this.id, p: this.me, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(2), m: moving })
  }

  sendChat(text: string, mid: string) {
    this.publish({ t: 'chat', id: this.id, p: this.me, text, mid })
  }

  sendTyping(on: boolean) {
    this.publish({ t: 'typing', id: this.id, p: this.me, on })
  }

  sendEdit(x: number, y: number, z: number, b: number) {
    this.publish({ t: 'edit', id: this.id, p: this.me, x, y, z, b })
  }

  leave() {
    this.publish({ t: 'bye', id: this.id, p: this.me })
    if (this.hb) window.clearInterval(this.hb)
    try {
      this.client?.end(true)
    } catch {
      /* ignore */
    }
  }
}

export const net = new Net()
