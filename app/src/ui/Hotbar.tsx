import { useEffect, useMemo } from 'react'
import { store, useStore, HOTBAR_SLOTS } from '../state/store'
import { BLOCKS, B } from '../game/blocks'
import { blockIcon } from '../game/blockIcons'
import { sfx } from '../game/sound'

// ---------------------------------------------------------------------------
// Minecraft-style block bar: nine numbered slots at the bottom, one selected,
// plus an inventory to choose which blocks sit in them.
// ---------------------------------------------------------------------------

export function Hotbar() {
  const hotbar = useStore((s) => s.hotbar)
  const slot = useStore((s) => s.slot)
  const inventoryOpen = useStore((s) => s.inventoryOpen)

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (/^Digit[1-9]$/.test(e.code)) {
        store.selectSlot(Number(e.code.slice(5)) - 1)
        sfx.click()
      } else if (e.code === 'KeyE') {
        store.set({ inventoryOpen: !store.get().inventoryOpen })
      } else if (e.code === 'Escape' && store.get().inventoryOpen) {
        store.set({ inventoryOpen: false })
      }
    }
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  }, [])

  return (
    <>
      <div className="tv-hotbar" dir="ltr">
        {hotbar.map((id, i) => (
          <button
            key={i}
            className={`tv-slot${i === slot ? ' is-on' : ''}`}
            onClick={() => {
              sfx.click()
              store.selectSlot(i)
            }}
            aria-label={BLOCKS[id]?.name ?? ''}
          >
            <img className="tv-slot-icon" src={blockIcon(id, 64)} alt="" draggable={false} />
            <span className="tv-slot-num">{i + 1}</span>
          </button>
        ))}
        <button
          className={`tv-slot tv-slot-bag${inventoryOpen ? ' is-on' : ''}`}
          onClick={() => {
            sfx.click()
            store.set({ inventoryOpen: !inventoryOpen })
          }}
          aria-label="كل البلوكات"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M4 8h16l-1.4 11.2a1.6 1.6 0 0 1-1.6 1.4H7a1.6 1.6 0 0 1-1.6-1.4L4 8z" />
            <path d="M9 8V6.2A3 3 0 0 1 12 3.2a3 3 0 0 1 3 3V8" />
          </svg>
        </button>
      </div>
      {inventoryOpen && <Inventory />}
    </>
  )
}

function Inventory() {
  const slot = useStore((s) => s.slot)
  const hotbar = useStore((s) => s.hotbar)
  const ids = useMemo(
    () =>
      Object.keys(BLOCKS)
        .map(Number)
        .filter((id) => id !== B.water)
        .sort((a, b) => a - b),
    [],
  )

  return (
    <>
      <div className="tv-scrim" onClick={() => store.set({ inventoryOpen: false })} />
      <div className="tv-inv">
        <div className="tv-inv-head">
          <span>البلوكات</span>
          <span className="tv-inv-sub">الخانة {slot + 1} من {HOTBAR_SLOTS}</span>
          <button onClick={() => store.set({ inventoryOpen: false })} aria-label="قفل">
            ×
          </button>
        </div>
        <div className="tv-inv-grid">
          {ids.map((id) => (
            <button
              key={id}
              className={`tv-inv-item${hotbar[slot] === id ? ' is-on' : ''}`}
              onClick={() => {
                sfx.click()
                store.assignBlock(id)
              }}
            >
              <img src={blockIcon(id, 64)} alt="" draggable={false} />
              <span>{BLOCKS[id].name}</span>
            </button>
          ))}
        </div>
        <div className="tv-inv-note">دوس على بلوك ينزل في الخانة المتحددة تحت. تغيّر الخانة من الشريط.</div>
      </div>
    </>
  )
}
