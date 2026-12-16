import { useEffect, useRef, useState } from 'react'
import { PLAYERS, type PlayerId } from '../config'
import { store, useStore } from '../state/store'
import { controls } from '../game/controls'
import { net } from '../net/net'
import { HOTBAR, BLOCKS, blockColor } from '../game/blocks'
import { showBubble } from '../App'

function Joystick() {
  const base = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const active = useRef(false)

  const update = (clientX: number, clientY: number) => {
    const el = base.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const max = r.width / 2
    let dx = clientX - cx
    let dy = clientY - cy
    const len = Math.hypot(dx, dy)
    if (len > max) {
      dx = (dx / len) * max
      dy = (dy / len) * max
    }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`
    controls.move.x = dx / max
    controls.move.z = -dy / max
  }

  const reset = () => {
    active.current = false
    controls.move.x = 0
    controls.move.z = 0
    if (knob.current) knob.current.style.transform = 'translate(0px, 0px)'
  }

  return (
    <div
      ref={base}
      className="tv-joy"
      onPointerDown={(e) => {
        active.current = true
        ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
        update(e.clientX, e.clientY)
      }}
      onPointerMove={(e) => {
        if (active.current) update(e.clientX, e.clientY)
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      onPointerLeave={() => active.current && reset()}
    >
      <div ref={knob} className="tv-joy-knob" />
    </div>
  )
}

function ChatDrawer({ me }: { me: PlayerId }) {
  const chat = useStore((s) => s.chat)
  const open = useStore((s) => s.chatOpen)
  const typing = useStore((s) => s.typing)
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const typingTimer = useRef<number | null>(null)

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [chat.length, open])

  const send = () => {
    const body = text.trim()
    if (!body) return
    const mid = Math.random().toString(36).slice(2, 10)
    store.addChat({ id: mid, from: me, text: body, ts: Date.now() })
    net.sendChat(body, mid)
    showBubble(me, body)
    net.sendTyping(false)
    setText('')
  }

  if (!open) return null

  return (
    <div className="tv-chat">
      <div className="tv-chat-head">
        <span>الكلام</span>
        <button onClick={() => store.set({ chatOpen: false })}>×</button>
      </div>
      <div className="tv-chat-list" ref={listRef}>
        {chat.length === 0 && <div className="tv-chat-empty">لسه مفيش كلام. اكتب أول حاجة.</div>}
        {chat.map((m) => (
          <div key={m.id} className={`tv-msg ${m.from === me ? 'is-me' : ''}`}>
            <span className="tv-msg-name">{PLAYERS[m.from].name}</span>
            <span className="tv-msg-text">{m.text}</span>
          </div>
        ))}
        {typing && <div className="tv-typing">بيكتب...</div>}
      </div>
      <div className="tv-chat-input">
        <input
          value={text}
          placeholder="اكتب هنا"
          onChange={(e) => {
            setText(e.target.value)
            net.sendTyping(true)
            if (typingTimer.current) window.clearTimeout(typingTimer.current)
            typingTimer.current = window.setTimeout(() => net.sendTyping(false), 1800)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') send()
          }}
        />
        <button onClick={send}>ابعت</button>
      </div>
    </div>
  )
}

export function Hud({ me }: { me: PlayerId }) {
  const mode = useStore((s) => s.mode)
  const block = useStore((s) => s.block)
  const netState = useStore((s) => s.net)
  const peerOnline = useStore((s) => s.peerOnline)
  const peerName = useStore((s) => s.peerName)
  const chatOpen = useStore((s) => s.chatOpen)
  const meCfg = PLAYERS[me]

  return (
    <>
      <div className="tv-top">
        <div className="tv-top-left">
          <span className="tv-logo">TWINVERSE</span>
          <span className={`tv-net tv-net-${netState}`}>
            {netState === 'online' ? 'متصل' : netState === 'connecting' ? 'بيوصل...' : 'مش متصل'}
          </span>
        </div>
        <div className="tv-presence">
          <span className={`tv-dot ${peerOnline ? 'is-on' : ''}`} />
          {peerOnline ? `${peerName || 'الطرف التاني'} موجود` : 'مستني الطرف التاني'}
        </div>
      </div>

      <div className="tv-actions">
        <button
          className={`tv-btn tv-btn-mode ${mode === 'break' ? 'is-break' : ''}`}
          onClick={() => store.set({ mode: mode === 'build' ? 'break' : 'build' })}
        >
          {mode === 'build' ? 'بناء' : 'تكسير'}
        </button>
        <button className="tv-btn tv-btn-jump" onPointerDown={() => (controls.jump = true)}>
          قفز
        </button>
        <button className="tv-btn tv-btn-chat" onClick={() => store.set({ chatOpen: !chatOpen })}>
          كلام
        </button>
      </div>

      <div className="tv-hotbar">
        {HOTBAR.map((id) => (
          <button
            key={id}
            className={`tv-slot ${block === id ? 'is-on' : ''}`}
            onClick={() => {
              store.set({ block: id, mode: 'build' })
            }}
          >
            <span className="tv-swatch" style={{ background: blockColor(id) }} />
            <span className="tv-slot-name">{BLOCKS[id].name}</span>
          </button>
        ))}
      </div>

      <Joystick />
      <ChatDrawer me={me} />
      <div className="tv-hint">
        اسحب عشان تلف الكاميرا · دوس على المكان عشان تحط أو تكسر · {meCfg.name}
      </div>
    </>
  )
}
