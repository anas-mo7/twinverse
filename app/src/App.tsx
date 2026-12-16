import { useEffect } from 'react'
import { Scene } from './game/Scene'
import { Login } from './ui/Login'
import { Hud } from './ui/Hud'
import { RotatePrompt, usePortrait } from './ui/Rotate'
import { net } from './net/net'
import { store, useStore } from './state/store'
import type { PlayerId } from './config'

export function showBubble(from: PlayerId, text: string) {
  store.set({ bubble: { from, text, until: Date.now() + 6500 } })
  window.setTimeout(() => {
    const b = store.get().bubble
    if (b && b.until <= Date.now()) store.set({ bubble: null })
  }, 6700)
}

export default function App() {
  const phase = useStore((s) => s.phase)
  const me = useStore((s) => s.me)
  const portrait = usePortrait()

  // Restore a session so a phone that already entered goes straight in.
  useEffect(() => {
    const saved = localStorage.getItem('twinverse.session')
    if (saved === 'anas' || saved === 'malak') store.set({ phase: 'world', me: saved })
  }, [])

  useEffect(() => {
    if (phase !== 'world' || !me) return
    net.start(me)
    net.onPeerChat = (from, text, mid) => {
      store.addChat({ id: mid, from, text, ts: Date.now() })
      showBubble(from, text)
      store.set({ typing: false })
    }
    net.onPeerTyping = (on) => store.set({ typing: on })
    net.onPeerLeave = () => store.set({ peerOnline: false, typing: false })
    const bye = () => net.leave()
    window.addEventListener('beforeunload', bye)
    return () => {
      window.removeEventListener('beforeunload', bye)
    }
  }, [phase, me])

  if (phase === 'login' || !me) return <Login />

  return (
    <div className="tv-app">
      <Scene me={me} />
      <Hud me={me} />
      {portrait && <RotatePrompt />}
    </div>
  )
}
