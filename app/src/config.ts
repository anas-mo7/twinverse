// ---------------------------------------------------------------------------
// TWINVERSE - build-time configuration
// ---------------------------------------------------------------------------

export type PlayerId = 'anas' | 'malak'

export interface PlayerConfig {
  id: PlayerId
  /** Display name shown in-world and in chat. */
  name: string
  /** Short label on the login card. */
  tag: string
  /** 4-digit entry PIN. Generated for each player; told to them directly. */
  pin: string
  /** Email for the allowlist. Empty until the two addresses are supplied. */
  email: string
  /** Character palette. */
  skin: string
  hair: string
  shirt: string
  pants: string
}

export const PLAYERS: Record<PlayerId, PlayerConfig> = {
  anas: {
    id: 'anas',
    name: 'أنس',
    tag: 'A',
    pin: '2246',
    email: '',
    skin: '#d9a066',
    hair: '#241a17',
    shirt: '#6f5bff',
    pants: '#20223a',
  },
  malak: {
    id: 'malak',
    name: 'ملاك',
    tag: 'M',
    pin: '7544',
    email: '',
    skin: '#f0c9a4',
    hair: '#3a2118',
    shirt: '#ff7ec8',
    pants: '#2b2340',
  },
}

/** Demo invite code. It only names the shared room; it is not an access control, and
 *  it ships inside the public bundle. Real accounts replace it in stage 2. */
export const INVITE_CODE = 'f9cq-mw6e'

/** Seeded terrain: the same island for both players, every load. */
export const WORLD_SEED = 20260906

export const WORLD = { W: 80, D: 80, H: 44, seaLevel: 6 }
