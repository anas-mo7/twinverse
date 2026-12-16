import { useEffect, useState } from 'react'

export function usePortrait() {
  const [portrait, setPortrait] = useState(false)
  useEffect(() => {
    const check = () => {
      const isPortrait = window.matchMedia('(orientation: portrait)').matches
      setPortrait(isPortrait && window.innerWidth < 1000)
    }
    check()
    window.addEventListener('resize', check)
    window.addEventListener('orientationchange', check)
    return () => {
      window.removeEventListener('resize', check)
      window.removeEventListener('orientationchange', check)
    }
  }, [])
  return portrait
}

export async function goLandscape() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen()
    }
  } catch {
    /* fullscreen refused: the phone can still be turned by hand */
  }
  try {
    const so = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined
    await so?.lock?.('landscape')
  } catch {
    /* lock unsupported (iOS): the rotate prompt stays until the phone is turned */
  }
}

export function RotatePrompt() {
  return (
    <div className="tv-rotate">
      <div className="tv-rotate-phone">
        <span />
      </div>
      <h2>لف الموبايل بالعرض</h2>
      <p>اللعبة بتشتغل بالوضع الأفقي. لف الموبايل على جنبه وكمّل.</p>
      <button onClick={() => void goLandscape()}>جرّب تكبير الشاشة</button>
    </div>
  )
}
