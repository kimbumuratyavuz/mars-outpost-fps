import type { Loadout, WeaponId } from './types.js';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  slot: 'primary' | 'secondary' | 'melee';
  category: string;
  description: string;
  fbxFile: string;
  damage: number;
  headshotMultiplier: number;
  pellets: number;
  fireRateRpm: number;
  magSize: number;
  reloadTimeSec: number;
  spreadHip: number;
  spreadAds: number;
  adsFov: number;
  isSniperScope?: boolean;
  automatic: boolean;
  range: number;
  moveSpeedMult: number;
  recoilPitch: number;
  recoilKickZ: number;
  tracerColor: number;
  soundType: 'ar' | 'smg' | 'shotgun' | 'sniper' | 'heavy' | 'pistol' | 'magnum' | 'knife';
  /** Target visual length in meters for 1st-person viewmodel normalization */
  vmLength: number;
  /** Target visual length in meters for 3rd-person character hand normalization */
  tpLength: number;
  /** CS 1.6 shop price ($) */
  price: number;
  /** CS 1.6 team availability in economy modes */
  team: 'both' | 'alpha' | 'omega';
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  ar_a: {
    id: 'ar_a',
    name: 'AR-A Pulse',
    shortName: 'AR-A',
    slot: 'primary',
    category: 'Taarruz Tüfeği',
    description: 'Dengeli tam otomatik, her mesafede güvenilir.',
    fbxFile: '/assets/weapons/AssaultRiffle_A.fbx',
    damage: 24,
    headshotMultiplier: 2.0,
    pellets: 1,
    fireRateRpm: 600,
    magSize: 30,
    reloadTimeSec: 1.9,
    spreadHip: 0.016,
    spreadAds: 0.004,
    adsFov: 56,
    automatic: true,
    range: 120,
    moveSpeedMult: 0.96,
    recoilPitch: 0.014,
    recoilKickZ: 0.045,
    tracerColor: 0x38bdf8,
    soundType: 'ar',
    vmLength: 0.62,
    tpLength: 0.85,
    price: 3100,
    team: 'omega',
  },
  ar_g: {
    id: 'ar_g',
    name: 'AR-G Tactical',
    shortName: 'AR-G',
    slot: 'primary',
    category: 'Taktik Tüfek',
    description: 'Yüksek mermi hasarı ve üstün orta-uzun menzil isabeti.',
    fbxFile: '/assets/weapons/AssaultRiffle_G.fbx',
    damage: 31,
    headshotMultiplier: 2.0,
    pellets: 1,
    fireRateRpm: 460,
    magSize: 24,
    reloadTimeSec: 2.0,
    spreadHip: 0.014,
    spreadAds: 0.0025,
    adsFov: 50,
    automatic: true,
    range: 135,
    moveSpeedMult: 0.94,
    recoilPitch: 0.019,
    recoilKickZ: 0.055,
    tracerColor: 0xfbbf24,
    soundType: 'ar',
    vmLength: 0.66,
    tpLength: 0.9,
    price: 2500,
    team: 'alpha',
  },
  uzi_c: {
    id: 'uzi_c',
    name: 'Uzi-C Vector',
    shortName: 'UZI-C',
    slot: 'primary',
    category: 'Hafif Makineli (SMG)',
    description: 'Çok yüksek atış hızı ve çevik hareket kabiliyeti.',
    fbxFile: '/assets/weapons/Uzi_C.fbx',
    damage: 17,
    headshotMultiplier: 1.85,
    pellets: 1,
    fireRateRpm: 860,
    magSize: 36,
    reloadTimeSec: 1.55,
    spreadHip: 0.022,
    spreadAds: 0.009,
    adsFov: 60,
    automatic: true,
    range: 85,
    moveSpeedMult: 1.04,
    recoilPitch: 0.011,
    recoilKickZ: 0.032,
    tracerColor: 0x22d3ee,
    soundType: 'smg',
    vmLength: 0.44,
    tpLength: 0.58,
    price: 1500,
    team: 'both',
  },
  shotgun_i: {
    id: 'shotgun_i',
    name: 'SG-I Breacher',
    shortName: 'SG-I',
    slot: 'primary',
    category: 'Pompalı Tüfek',
    description: '8 saçma ile yakın mesafede tek atışta yıkıcı etki.',
    fbxFile: '/assets/weapons/Shotgun_I.fbx',
    damage: 15,
    headshotMultiplier: 1.65,
    pellets: 8,
    fireRateRpm: 78,
    magSize: 8,
    reloadTimeSec: 2.35,
    spreadHip: 0.068,
    spreadAds: 0.045,
    adsFov: 62,
    automatic: false,
    range: 42,
    moveSpeedMult: 0.98,
    recoilPitch: 0.048,
    recoilKickZ: 0.095,
    tracerColor: 0xf97316,
    soundType: 'shotgun',
    vmLength: 0.68,
    tpLength: 0.88,
    price: 1700,
    team: 'both',
  },
  rifle_a: {
    id: 'rifle_a',
    name: 'R-A Rail Sniper',
    shortName: 'R-A SNIPER',
    slot: 'primary',
    category: 'Keskin Nişancı',
    description: 'Dürbünlü hassas tüfek; kafa vuruşunda anında eleme.',
    fbxFile: '/assets/weapons/Riffle_A.fbx',
    damage: 78,
    headshotMultiplier: 2.1,
    pellets: 1,
    fireRateRpm: 52,
    magSize: 6,
    reloadTimeSec: 2.5,
    spreadHip: 0.055,
    spreadAds: 0.0006,
    adsFov: 26,
    isSniperScope: true,
    automatic: false,
    range: 180,
    moveSpeedMult: 0.9,
    recoilPitch: 0.055,
    recoilKickZ: 0.11,
    tracerColor: 0xe879f9,
    soundType: 'sniper',
    vmLength: 0.78,
    tpLength: 1.05,
    price: 4750,
    team: 'both',
  },
  heavy_f: {
    id: 'heavy_f',
    name: 'HW-F Vulcan',
    shortName: 'HW-F',
    slot: 'primary',
    category: 'Ağır Makineli',
    description: '60 mermilik dev şarjör ile sürekli baskı ateşi.',
    fbxFile: '/assets/weapons/HeavyWeapon_F.fbx',
    damage: 22,
    headshotMultiplier: 1.85,
    pellets: 1,
    fireRateRpm: 650,
    magSize: 60,
    reloadTimeSec: 3.1,
    spreadHip: 0.028,
    spreadAds: 0.011,
    adsFov: 58,
    automatic: true,
    range: 115,
    moveSpeedMult: 0.84,
    recoilPitch: 0.017,
    recoilKickZ: 0.05,
    tracerColor: 0xfacc15,
    soundType: 'heavy',
    vmLength: 0.72,
    tpLength: 0.96,
    price: 5750,
    team: 'both',
  },
  gun_a: {
    id: 'gun_a',
    name: 'CZ75-Auto (P-A Sidearm)',
    shortName: 'CZ75',
    slot: 'secondary',
    category: 'Otomatik Tabanca',
    description: 'Tam otomatik, basılı tutunca seri ateş eden yedek silah.',
    fbxFile: '/assets/weapons/Gun_A.fbx',
    damage: 24,
    headshotMultiplier: 2.0,
    pellets: 1,
    fireRateRpm: 640,
    magSize: 18,
    reloadTimeSec: 1.35,
    spreadHip: 0.016,
    spreadAds: 0.006,
    adsFov: 62,
    automatic: true,
    range: 80,
    moveSpeedMult: 1.06,
    recoilPitch: 0.013,
    recoilKickZ: 0.032,
    tracerColor: 0x93c5fd,
    soundType: 'pistol',
    vmLength: 0.28,
    tpLength: 0.36,
    price: 500,
    team: 'both',
  },
  gun_b: {
    id: 'gun_b',
    name: 'P-B Magnum',
    shortName: 'P-B',
    slot: 'secondary',
    category: 'Ağır Tabanca',
    description: 'Yüksek kalibre; iki gövde veya tek kafa vuruşu.',
    fbxFile: '/assets/weapons/Gun_B.fbx',
    damage: 44,
    headshotMultiplier: 2.2,
    pellets: 1,
    fireRateRpm: 210,
    magSize: 8,
    reloadTimeSec: 1.65,
    spreadHip: 0.016,
    spreadAds: 0.003,
    adsFov: 58,
    automatic: false,
    range: 95,
    moveSpeedMult: 1.03,
    recoilPitch: 0.036,
    recoilKickZ: 0.068,
    tracerColor: 0xfb7185,
    soundType: 'magnum',
    vmLength: 0.32,
    tpLength: 0.4,
    price: 650,
    team: 'both',
  },
  knife: {
    id: 'knife',
    name: 'Taktik Bıçak',
    shortName: 'BIÇAK',
    slot: 'melee',
    category: 'Yakın Dövüş',
    description: 'En yüksek koşu hızı ve sessiz yakın mesafe saldırısı.',
    fbxFile: '',
    damage: 55,
    headshotMultiplier: 1.85,
    pellets: 1,
    fireRateRpm: 115,
    magSize: 1,
    reloadTimeSec: 0.5,
    spreadHip: 0.0,
    spreadAds: 0.0,
    adsFov: 75,
    automatic: false,
    range: 2.65,
    moveSpeedMult: 1.14,
    recoilPitch: 0.008,
    recoilKickZ: 0.02,
    tracerColor: 0xffffff,
    soundType: 'knife',
    vmLength: 0.34,
    tpLength: 0.42,
    price: 0,
    team: 'both',
  },
};

export const PRIMARY_WEAPONS: WeaponDef[] = Object.values(WEAPONS).filter(
  (w) => w.slot === 'primary'
);

export const SECONDARY_WEAPONS: WeaponDef[] = Object.values(WEAPONS).filter(
  (w) => w.slot === 'secondary'
);

export const ALL_WEAPON_IDS: WeaponId[] = (Object.keys(WEAPONS) as WeaponId[]).filter(
  (id) => id !== 'knife'
);

export const DEFAULT_LOADOUT: Loadout = {
  primary: 'ar_a',
  secondary: 'gun_a',
};

export function isValidWeaponId(id: string): id is WeaponId {
  return id in WEAPONS;
}
