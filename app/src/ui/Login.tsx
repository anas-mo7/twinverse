import { useEffect, useRef, useState } from 'react'
import { PLAYERS, type PlayerId } from '../config'
import { store } from '../state/store'
import { goLandscape } from './Rotate'

function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    let raf = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      canvas.width = canvas.clientWidth * dpr
      canvas.height = canvas.clientHeight * dpr
    }
    resize()
    window.addEventListener('resize', resize)
    const stars = Array.from({ length: 190 }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.2 + Math.random() * 0.9,
      r: 0.4 + Math.random() * 1.6,
      tw: Math.random() * Math.PI * 2,
    }))
    let t = 0
    const draw = () => {
      t += 0.016
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)
      const g = ctx.createRadialGradient(w * 0.5, h * 0.62, 0, w * 0.5, h * 0.62, Math.max(w, h) * 0.8)
      g.addColorStop(0, 'rgba(96,64,180,0.42)')
      g.addColorStop(0.45, 'rgba(40,24,80,0.28)')
      g.addColorStop(1, 'rgba(6,5,14,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      stars.forEach((s) => {
        s.x += 0.00006 * s.z
        if (s.x > 1) s.x = 0
        const alpha = 0.35 + Math.sin(t * 1.4 + s.tw) * 0.3 + s.z * 0.3
        ctx.beginPath()
        ctx.fillStyle = `rgba(${220 + s.z * 30},${214 + s.z * 20},255,${Math.min(1, alpha)})`
        ctx.arc(s.x * w, s.y * h, s.r * dpr * s.z, 0, Math.PI * 2)
        ctx.fill()
      })
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])
  return <canvas ref={ref} className="tv-stars" />
}

export function Login() {
  const [picking, setPicking] = useState<PlayerId | null>(null)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  const enter = (id: PlayerId) => {
    localStorage.setItem('twinverse.session', id)
    void goLandscape()
    store.set({ phase: 'world', me: id })
  }

  const press = (digit: string) => {
    setError('')
    const next = (pin + digit).slice(0, 4)
    setPin(next)
    if (next.length === 4) {
      const cfg = picking ? PLAYERS[picking] : null
      if (cfg && next === cfg.pin) {
        window.setTimeout(() => enter(cfg.id), 120)
      } else {
        window.setTimeout(() => {
          setError('الرقم غلط، جرب تاني')
          setPin('')
        }, 160)
      }
    }
  }

  return (
    <div className="tv-login">
      <Starfield />
      <div className="tv-login-inner">
        <div className="tv-brand">
          <div className="tv-brand-mark" />
          <h1>TWINVERSE</h1>
          <p>نسخة لسه بتتبني. الرقم بيتأكد على تليفونك مش على سيرفر، وأي حد يفتح كود الصفحة يقدر يلاقيه. لسه مفيش حسابات حقيقية.</p>
        </div>

        <div className="tv-cards">
          {(['anas', 'malak'] as PlayerId[]).map((id) => {
            const p = PLAYERS[id]
            return (
              <button
                key={id}
                className={`tv-card ${picking === id ? 'is-active' : ''}`}
                onClick={() => {
                  setPicking(id)
                  setPin('')
                  setError('')
                }}
              >
                <span className="tv-avatar" style={{ background: `linear-gradient(150deg, ${p.shirt}, ${p.pants})` }}>
                  {p.tag}
                </span>
                <span className="tv-card-name">{p.name}</span>
                <span className="tv-card-sub">كوكب {p.name}</span>
              </button>
            )
          })}
        </div>

        {picking && (
          <div className="tv-pin">
            <div className="tv-pin-head">
              <span>دخل رقم {PLAYERS[picking].name}</span>
              <button className="tv-pin-close" onClick={() => setPicking(null)} aria-label="إلغاء">
                ×
              </button>
            </div>
            <div className="tv-pin-dots">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={i < pin.length ? 'is-filled' : ''} />
              ))}
            </div>
            {error && <div className="tv-pin-error">{error}</div>}
            <div className="tv-keypad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button key={d} onClick={() => press(d)}>
                  {d}
                </button>
              ))}
              <button className="is-ghost" onClick={() => setPin('')}>
                مسح
              </button>
              <button onClick={() => press('0')}>0</button>
              <button
                className="is-ghost"
                onClick={() => {
                  setPin(pin.slice(0, -1))
                  setError('')
                }}
              >
                ⌫
              </button>
            </div>
          </div>
        )}

        <div className="tv-login-foot">
          <span className="tv-dot" /> نسخة تجريبية: الكلام والتعديلات بتمشي على سيرفر عام مفتوح، فأي حد معاه الرابط والرقم يقدر يدخل ويشوف ويعدّل
        </div>
      </div>
    </div>
  )
}
