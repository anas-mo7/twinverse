import { useEffect, useRef, useState } from 'react'
import { PLAYERS, type PlayerId } from '../config'
import { store, useStore } from '../state/store'
import { controls } from '../game/controls'
import { net } from '../net/net'
import { HOTBAR, BLOCKS, blockColor } from '../game/blocks'
import { showBubble } from '../App'
import { sfx } from '../game/sound'
import { water } from '../game/water'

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
    sfx.message()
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

function Settings({ me }: { me: PlayerId }) {
  const quality = useStore((s) => s.quality)
  const sound = useStore((s) => s.sound)
  const sens = useStore((s) => s.sens)
  const netState = useStore((s) => s.net)
  const peerOnline = useStore((s) => s.peerOnline)
  const peerName = useStore((s) => s.peerName)
  const meCfg = PLAYERS[me]

  return (
    <div className="tv-settings">
      <div className="tv-settings-head">
        <span>الإعدادات</span>
        <button onClick={() => store.set({ settingsOpen: false })} aria-label="قفل">×</button>
      </div>

      <div className="tv-set-row">
        <span className="tv-set-label">الجرافيك</span>
        <div className="tv-seg">
          <button className={quality === 'high' ? 'is-on' : ''} onClick={() => store.set({ quality: 'high' })}>
            عالي
          </button>
          <button className={quality === 'light' ? 'is-on' : ''} onClick={() => store.set({ quality: 'light' })}>
            خفيف
          </button>
        </div>
      </div>

      <div className="tv-set-row">
        <span className="tv-set-label">الصوت</span>
        <div className="tv-seg">
          <button className={sound ? 'is-on' : ''} onClick={() => store.set({ sound: true })}>
            مفتوح
          </button>
          <button className={!sound ? 'is-on' : ''} onClick={() => store.set({ sound: false })}>
            مقفول
          </button>
        </div>
      </div>

      <div className="tv-set-row">
        <span className="tv-set-label">حساسية الكاميرا</span>
        <input
          className="tv-range"
          type="range"
          min={0.4}
          max={2}
          step={0.1}
          value={sens}
          onChange={(e) => store.set({ sens: Number(e.target.value) })}
        />
      </div>

      <div className="tv-set-info">
        <div>
          <span className={`tv-dot ${netState === 'online' ? 'is-on' : ''}`} />{' '}
          {netState === 'online' ? 'متصل بالسيرفر' : netState === 'connecting' ? 'بيوصل...' : 'مش متصل'}
        </div>
        <div>
          <span className={`tv-dot ${peerOnline ? 'is-on' : ''}`} />{' '}
          {peerOnline ? `${peerName || 'الطرف التاني'} موجود` : 'مستني الطرف التاني'}
        </div>
        <div className="tv-set-note">نسخة تجريبية · {meCfg.name}</div>
      </div>
    </div>
  )
}

function BreathMeter() {
  const [state, setState] = useState({ breath: 1, under: false })
  const last = useRef(1)
  useEffect(() => {
    let id = 0
    const tick = () => {
      const b = water.breath
      if (Math.abs(b - last.current) > 0.02) {
        last.current = b
        setState({ breath: b, under: water.headUnder })
      } else if (water.headUnder !== state.under) {
        setState({ breath: b, under: water.headUnder })
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [state.under])

  if (!state.under && state.breath > 0.995) return null
  return (
    <>
      <div className={`tv-underwater ${state.under ? 'is-on' : ''}`} />
      <div className={`tv-breath ${state.breath < 0.3 ? 'is-low' : ''}`}>
        <div className="tv-breath-fill" style={{ width: `${Math.round(state.breath * 100)}%` }} />
      </div>
    </>
  )
}

export function Hud({ me }: { me: PlayerId }) {
  const mode = useStore((s) => s.mode)
  const block = useStore((s) => s.block)
  const chatOpen = useStore((s) => s.chatOpen)
  const settingsOpen = useStore((s) => s.settingsOpen)

  return (
    <>
      <button
        className="tv-gear"
        onClick={() => store.set({ settingsOpen: !settingsOpen })}
        aria-label="الإعدادات"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z" />
        </svg>
      </button>

      <div className="tv-actions">
        <button
          className={`tv-btn tv-btn-mode ${mode === 'break' ? 'is-break' : ''}`}
          onClick={() => {
            sfx.click()
            store.set({ mode: mode === 'build' ? 'break' : 'build' })
          }}
        >
          {mode === 'build' ? 'بناء' : 'تكسر'}
        </button>
        <button
          className="tv-btn tv-btn-jump"
          onPointerDown={() => {
            controls.jump = true
          }}
        >
          {water.submerged ? 'طلوع' : 'قفز'}
        </button>
        <button
          className="tv-btn tv-btn-chat"
          onClick={() => {
            sfx.click()
            store.set({ chatOpen: !chatOpen })
          }}
        >
          كلام
        </button>
      </div>

      <div className="tv-hotbar">
        {HOTBAR.map((id) => (
          <button
            key={id}
            className={`tv-slot ${block === id ? 'is-on' : ''}`}
            onClick={() => {
              sfx.click()
              store.set({ block: id, mode: 'build' })
            }}
          >
            <span className="tv-swatch" style={{ background: blockColor(id) }} />
            <span className="tv-slot-name">{BLOCKS[id].name}</span>
          </button>
        ))}
      </div>

      <Joystick />
      <BreathMeter />
      <ChatDrawer me={me} />
      {settingsOpen && (
        <>
          <div className="tv-scrim" onClick={() => store.set({ settingsOpen: false })} />
          <Settings me={me} />
        </>
      )}
    </>
  )
}
