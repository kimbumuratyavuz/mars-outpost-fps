import '@shared/maps/index';
import { MAP_LIST, coerceModeForMap, getMap, getMapAllowedModes, getRegionAt } from '@shared/mapData';
import type {
  GameMode,
  GameSnapshot,
  KillFeedEntry,
  Loadout,
  MapId,
  MatchEndPayload,
  RoomStatePayload,
  RoomSummary,
  TeamId,
  Vec3,
  WeaponId,
} from '@shared/types';
import {
  DEFAULT_LOADOUT,
  PRIMARY_WEAPONS,
  SECONDARY_WEAPONS,
  WEAPONS,
} from '@shared/weapons';
import { GameEngine } from './game/GameEngine';
import type { LocalPlayerState } from './game/PlayerController';
import { NetworkClient } from './net/NetworkClient';
import {
  bindFullscreenButtons,
  enterFullscreen,
  isFullscreenActive,
  isMobileOrTouchDevice,
} from './ui/FullscreenManager';
import { Minimap } from './ui/Minimap';
import { TouchControls } from './ui/TouchControls';
import { CharacterShowcaseModal } from './ui/CharacterShowcaseModal';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const MODE_LABELS: Record<GameMode, string> = {
  bomb: 'BOMBA İMHA',
  tdm: 'DEATHMATCH',
  rounds: '5v5 TAKTİKSEL',
};

function syncModeSelectForMap(
  sel: HTMLSelectElement | null,
  mapId: MapId,
  preferredMode?: GameMode
): GameMode {
  const allowed = getMapAllowedModes(mapId);
  const current = preferredMode ?? ((sel?.value as GameMode) || 'bomb');
  const coerced = coerceModeForMap(mapId, current);
  if (sel) {
    for (const opt of Array.from(sel.options)) {
      opt.disabled = !allowed.includes(opt.value as GameMode);
    }
    sel.value = coerced;
  }
  return coerced;
}

function getWebMinimapSrc(mapId: MapId): string {
  const m = getMap(mapId);
  const src = m.minimapImage;
  if (src) {
    return src.startsWith('res://') ? '/' + src.slice(6) : src;
  }
  return `/assets/maps/${mapId}_minimap.png`;
}

function populateMapSelects(): void {
  const createSel = $<HTMLSelectElement>('create-map');
  const lobbySel = $<HTMLSelectElement>('lobby-map-select');
  for (const sel of [createSel, lobbySel]) {
    if (!sel) continue;
    sel.innerHTML = '';
    for (const m of MAP_LIST) {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `${m.name} — ${m.tag}`;
      sel.appendChild(opt);
    }
  }
}

function renderCreateMapCards(onSelect: (mapId: MapId) => void): void {
  const wrap = $('create-map-cards');
  if (!wrap) return;
  const activeId = ($<HTMLSelectElement>('create-map')?.value || MAP_LIST[0]?.id || 'de_dust2') as MapId;
  wrap.innerHTML = '';
  for (const m of MAP_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `map-card ${m.id === activeId ? 'selected' : ''}`;
    btn.dataset.mapId = m.id;
    btn.innerHTML = `
      <img class="map-card-thumb" src="${getWebMinimapSrc(m.id)}" alt="${escapeHtml(m.name)}" />
      <div class="map-card-meta">
        <strong>${escapeHtml(m.name)}</strong>
        <span>${escapeHtml(m.tag)}</span>
      </div>
    `;
    btn.addEventListener('click', () => onSelect(m.id));
    wrap.appendChild(btn);
  }
}

function syncCreateMapCards(activeMapId: MapId): void {
  const wrap = $('create-map-cards');
  if (!wrap) return;
  wrap.querySelectorAll<HTMLButtonElement>('.map-card').forEach((card) => {
    card.classList.toggle('selected', card.dataset.mapId === activeMapId);
  });
}

function updateLobbyMapPreview(mapId: MapId): void {
  const m = getMap(mapId);
  const img = $<HTMLImageElement>('lobby-map-img');
  const nameEl = $('lobby-map-name');
  const tagEl = $('lobby-map-tag');
  if (img) img.src = getWebMinimapSrc(mapId);
  if (nameEl) nameEl.textContent = m.name.toUpperCase();
  if (tagEl) tagEl.textContent = m.tag;
}

let currentRoom: RoomStatePayload | null = null;
let myLoadout: Loadout = { ...DEFAULT_LOADOUT };
let bannerTimeout: number | null = null;
let hitmarkerTimeout: number | null = null;
let damageTimeout: number | null = null;
let scoreboardOpen = false;
let weaponShopOpen = false;
let lastDeathInfo: KillFeedEntry | null = null;
let myCanBuyWeapon = true;
let myBuyTimeLeftSec = 10;

interface ActiveDamageArc {
  el: HTMLDivElement;
  attackerPos: Vec3;
  createdAt: number;
  durationMs: number;
}
const activeDamageArcs: ActiveDamageArc[] = [];

function spawnDamageIndicator(attackerPos: Vec3, damage: number, headshot: boolean): void {
  const container = $('damage-indicators');
  const el = document.createElement('div');
  el.className = 'dmg-arc';
  const strokeW = headshot || damage >= 50 ? 11 : 7.5;
  const color = headshot ? '#f5d061' : '#ff4655';
  el.innerHTML = `
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <path
        d="M 74 26 A 106 106 0 0 1 166 26"
        fill="none"
        stroke="${color}"
        stroke-width="${strokeW}"
        stroke-linecap="butt"
      />
      <polygon points="120,6 111,21 129,21" fill="#ffffff" />
    </svg>
  `;
  container.appendChild(el);
  activeDamageArcs.push({
    el,
    attackerPos: { ...attackerPos },
    createdAt: performance.now(),
    durationMs: 1150,
  });

  while (activeDamageArcs.length > 6) {
    const oldest = activeDamageArcs.shift();
    oldest?.el.remove();
  }
}

function updateDamageIndicators(myPos: Vec3, myYaw: number): void {
  if (activeDamageArcs.length === 0) return;
  const now = performance.now();
  const fwdX = -Math.sin(myYaw);
  const fwdZ = -Math.cos(myYaw);
  const rightX = Math.cos(myYaw);
  const rightZ = -Math.sin(myYaw);

  for (let i = activeDamageArcs.length - 1; i >= 0; i--) {
    const arc = activeDamageArcs[i];
    const age = now - arc.createdAt;
    if (age >= arc.durationMs) {
      arc.el.remove();
      activeDamageArcs.splice(i, 1);
      continue;
    }

    const dx = arc.attackerPos.x - myPos.x;
    const dz = arc.attackerPos.z - myPos.z;
    const localForward = dx * fwdX + dz * fwdZ;
    const localRight = dx * rightX + dz * rightZ;
    const angleDeg = (Math.atan2(localRight, localForward) * 180) / Math.PI;

    const alpha = Math.max(0, 1 - age / arc.durationMs);
    arc.el.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
    arc.el.style.opacity = String(alpha.toFixed(3));
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[ch] || ch;
  });
}

function showToast(msg: string, isError = false): void {
  const wrap = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${isError ? 'error' : ''}`;
  el.textContent = msg;
  wrap.appendChild(el);
  window.setTimeout(() => el.remove(), 3600);
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function showScreen(screen: 'loading' | 'home' | 'lobby' | 'game' | 'end'): void {
  $('loading-overlay').classList.toggle('visible', screen === 'loading');
  $('home-screen').classList.toggle('visible', screen === 'home');
  $('lobby-screen').classList.toggle('visible', screen === 'lobby');
  $('hud-layer').classList.toggle('hidden', screen !== 'game');
  $('match-end-screen').classList.toggle('visible', screen === 'end');
  const menuBg = document.getElementById('menu-backdrop');
  if (menuBg) {
    menuBg.classList.toggle('hidden', screen !== 'loading');
  }

  if (screen === 'game') {
    if (!weaponShopOpen && !scoreboardOpen) {
      $('pause-overlay').classList.add('visible');
    }
  } else {
    weaponShopOpen = false;
    scoreboardOpen = false;
    $('weapon-shop-overlay').classList.remove('visible');
    $('pause-overlay').classList.remove('visible');
    $('scoreboard-overlay').classList.add('hidden');
  }
}

function getNickname(): string {
  const val = ($<HTMLInputElement>('nickname-input').value || '').trim();
  if (val) {
    try {
      localStorage.setItem('mars_fps_nick', val);
    } catch {}
    return val;
  }
  return 'Pilot';
}

function initNickname(): void {
  const input = $<HTMLInputElement>('nickname-input');
  let saved = '';
  try {
    saved = localStorage.getItem('mars_fps_nick') || '';
  } catch {}
  input.value = saved || `Pilot-${Math.floor(1000 + Math.random() * 9000)}`;
}

function showCenterBanner(text: string, durationMs = 2600): void {
  const el = $('center-banner');
  el.textContent = text;
  el.classList.remove('hidden');
  if (bannerTimeout !== null) clearTimeout(bannerTimeout);
  bannerTimeout = window.setTimeout(() => {
    el.classList.add('hidden');
  }, durationMs);
}

function pushKillFeed(entry: KillFeedEntry): void {
  const feed = $('kill-feed');
  const item = document.createElement('div');
  item.className = 'kill-item';
  const kCls = entry.killerTeam === 'alpha' ? 'alpha-text' : 'omega-text';
  const vCls = entry.victimTeam === 'alpha' ? 'alpha-text' : 'omega-text';
  const wShort =
    entry.weaponId === 'grenade'
      ? 'BOMBA'
      : entry.weaponId === 'c4'
      ? 'C4'
      : WEAPONS[entry.weaponId]?.shortName || entry.weaponId;
  const hs = entry.headshot ? ' 🎯HS' : '';
  item.innerHTML = `<span class="${kCls}">${escapeHtml(entry.killerName)}</span> <span class="muted">[${wShort}${hs}]</span> <span class="${vCls}">${escapeHtml(entry.victimName)}</span>`;
  feed.prepend(item);
  while (feed.children.length > 6) {
    feed.lastElementChild?.remove();
  }
  window.setTimeout(() => item.remove(), 6500);
}

function renderPublicRooms(rooms: RoomSummary[], onJoin: (id: string) => void): void {
  const container = $('public-rooms-list');
  if (rooms.length === 0) {
    container.innerHTML = '<div class="empty-note">Henüz açık oda yok. İlk odayı sen kur!</div>';
    return;
  }
  container.innerHTML = '';
  for (const r of rooms) {
    const row = document.createElement('div');
    row.className = 'room-item';
    const mapInfo = getMap(r.mapId);
    row.innerHTML = `
      <div>
        <div class="room-item-title">${escapeHtml(r.roomName)} <span class="muted">(${r.roomId})</span></div>
        <div class="room-item-meta">${mapInfo.name} · ${MODE_LABELS[r.mode]} · ${r.playerCount}/${r.maxPlayers} Oyuncu · ${r.status === 'playing' ? 'Maçta' : 'Lobide'}</div>
      </div>
      <button class="btn btn-accent btn-sm">Katıl</button>
    `;
    row.querySelector('button')!.addEventListener('click', () => onJoin(r.roomId));
    container.appendChild(row);
  }
}

function renderLoadoutChips(
  net: NetworkClient,
  thumbs?: Map<WeaponId, string>
): void {
  const primGrid = $('primary-weapons-grid');
  const secGrid = $('secondary-weapons-grid');
  primGrid.innerHTML = '';
  secGrid.innerHTML = '';

  for (const w of PRIMARY_WEAPONS) {
    const btn = document.createElement('button');
    const imgUrl = thumbs?.get(w.id);
    btn.className = `weapon-chip ${myLoadout.primary === w.id ? 'selected' : ''}`;
    btn.innerHTML = `
      ${imgUrl ? `<img class="chip-weapon-img" src="${imgUrl}" alt="${w.name}" />` : ''}
      <div>
        <strong>${w.name}</strong>
        <small>${w.damage} DMG · ${w.magSize} Mermi</small>
      </div>
    `;
    btn.addEventListener('click', () => {
      myLoadout.primary = w.id;
      net.updateLoadout({ primary: w.id });
      renderLoadoutChips(net, thumbs);
      syncPauseLoadoutSelects();
    });
    primGrid.appendChild(btn);
  }

  for (const w of SECONDARY_WEAPONS) {
    const btn = document.createElement('button');
    const imgUrl = thumbs?.get(w.id);
    btn.className = `weapon-chip ${myLoadout.secondary === w.id ? 'selected' : ''}`;
    btn.innerHTML = `
      ${imgUrl ? `<img class="chip-weapon-img" src="${imgUrl}" alt="${w.name}" />` : ''}
      <div>
        <strong>${w.name}</strong>
        <small>${w.damage} DMG · ${w.magSize} Mermi</small>
      </div>
    `;
    btn.addEventListener('click', () => {
      myLoadout.secondary = w.id;
      net.updateLoadout({ secondary: w.id });
      renderLoadoutChips(net, thumbs);
      syncPauseLoadoutSelects();
    });
    secGrid.appendChild(btn);
  }
}

function syncPauseLoadoutSelects(): void {
  const pSel = $<HTMLSelectElement>('pause-primary-select');
  const sSel = $<HTMLSelectElement>('pause-secondary-select');
  if (pSel.options.length === 0) {
    for (const w of PRIMARY_WEAPONS) {
      const opt = document.createElement('option');
      opt.value = w.id;
      opt.textContent = `Ana: ${w.name}`;
      pSel.appendChild(opt);
    }
  }
  if (sSel.options.length === 0) {
    for (const w of SECONDARY_WEAPONS) {
      const opt = document.createElement('option');
      opt.value = w.id;
      opt.textContent = `İkincil: ${w.name}`;
      sSel.appendChild(opt);
    }
  }
  pSel.value = myLoadout.primary;
  sSel.value = myLoadout.secondary;
}

function renderLobby(
  state: RoomStatePayload,
  net: NetworkClient,
  thumbs?: Map<WeaponId, string>
): void {
  const isHost = state.hostId === net.myId;
  document.querySelectorAll<HTMLElement>('.host-only').forEach((el) => {
    el.classList.toggle('hidden', !isHost);
  });
  document.querySelectorAll<HTMLElement>('.guest-only').forEach((el) => {
    el.classList.toggle('hidden', isHost);
  });
  document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('.host-control').forEach((el) => {
    el.disabled = !isHost;
  });

  $('lobby-room-name').textContent = state.settings.roomName;
  $('lobby-room-id').textContent = state.roomId;
  $('lobby-mode-pill').textContent = MODE_LABELS[state.settings.mode];
  const activeMap = getMap(state.settings.mapId);
  $('lobby-map-pill').textContent = `${activeMap.name.toUpperCase()} · ${activeMap.tag}`;
  updateLobbyMapPreview(state.settings.mapId);

  $<HTMLSelectElement>('lobby-map-select').value = state.settings.mapId;
  syncModeSelectForMap($<HTMLSelectElement>('lobby-mode-select'), state.settings.mapId, state.settings.mode);
  $<HTMLInputElement>('lobby-score-limit').value = String(state.settings.scoreLimit);
  $<HTMLInputElement>('lobby-time-limit').value = String(state.settings.timeLimitSec);

  $('lobby-score-label').textContent = state.settings.mode === 'tdm' ? 'Öldürme Limiti' : 'Tur Limiti';

  const renderTeamSlots = (team: TeamId, containerId: string, countId: string) => {
    const members = state.players.filter((p) => p.team === team);
    $(countId).textContent = `${members.length} / ${state.settings.maxPerTeam}`;
    const list = $(containerId);
    list.innerHTML = '';

    for (let i = 0; i < state.settings.maxPerTeam; i++) {
      const p = members[i];
      const slot = document.createElement('div');
      if (!p) {
        slot.className = 'player-slot empty';
        slot.textContent = 'Boş Slot (5v5)';
        list.appendChild(slot);
        continue;
      }

      const isMe = p.id === net.myId;
      slot.className = `player-slot ${isMe ? 'me' : ''}`;
      const badges = [
        p.isHost ? '<span class="badge-host">HOST</span>' : '',
        p.isBot ? '<span class="badge-bot">BOT</span>' : '',
      ].join('');
      const wShort = WEAPONS[p.loadout.primary]?.shortName || '';

      slot.innerHTML = `
        <div class="slot-info">
          <strong>${escapeHtml(p.nickname)}${isMe ? ' (Sen)' : ''}</strong>
          ${badges}
          <span class="badge-weapon">${wShort}</span>
        </div>
        ${
          isHost && !isMe
            ? `<button class="btn btn-danger btn-sm kick-btn">${p.isBot ? 'Kaldır' : 'At (Kick)'}</button>`
            : ''
        }
      `;
      const kickBtn = slot.querySelector('.kick-btn');
      if (kickBtn) {
        kickBtn.addEventListener('click', async () => {
          const res = p.isBot ? await net.removeBot(p.id) : await net.kickPlayer(p.id);
          if (!res.ok && res.error) showToast(res.error, true);
        });
      }
      list.appendChild(slot);
    }
  };

  renderTeamSlots('alpha', 'alpha-slots', 'alpha-count');
  renderTeamSlots('omega', 'omega-slots', 'omega-count');

  const me = state.players.find((p) => p.id === net.myId);
  if (me) {
    myLoadout = { ...me.loadout };
    renderLoadoutChips(net, thumbs);
    syncPauseLoadoutSelects();
  }
}

function renderScoreboard(state: RoomStatePayload, snap: GameSnapshot | null, net: NetworkClient): void {
  const isHost = state.hostId === net.myId;
  $('sb-room-id').textContent = `ODA: ${state.roomId}`;
  $('sb-alpha-score').textContent = String(snap ? snap.scores.alpha : state.scores.alpha);
  $('sb-omega-score').textContent = String(snap ? snap.scores.omega : state.scores.omega);

  const fillTable = (team: TeamId, bodyId: string) => {
    const tbody = $(bodyId);
    tbody.innerHTML = '';
    const rows = state.players
      .filter((p) => p.team === team)
      .map((p) => {
        const live = snap?.players.find((sp) => sp.id === p.id);
        return {
          ...p,
          kills: live ? live.kills : p.kills,
          deaths: live ? live.deaths : p.deaths,
          score: live ? live.score : p.score,
        };
      })
      .sort((a, b) => b.score - a.score || b.kills - a.kills);

    for (const p of rows) {
      const tr = document.createElement('tr');
      const canKick = isHost && p.id !== net.myId;
      tr.innerHTML = `
        <td>${escapeHtml(p.nickname)}${p.isHost ? ' ★' : ''}${p.isBot ? ' [BOT]' : ''}</td>
        <td>${p.kills}</td>
        <td>${p.deaths}</td>
        <td>${p.score}</td>
        <td>${p.isBot ? '-' : `${p.ping}ms`}</td>
        <td class="${isHost ? '' : 'hidden'}">
          ${canKick ? '<button class="btn btn-danger btn-sm sb-kick">At</button>' : ''}
        </td>
      `;
      tr.querySelector('.sb-kick')?.addEventListener('click', async () => {
        const res = p.isBot ? await net.removeBot(p.id) : await net.kickPlayer(p.id);
        if (!res.ok && res.error) showToast(res.error, true);
      });
      tbody.appendChild(tr);
    }
  };

  fillTable('alpha', 'sb-alpha-body');
  fillTable('omega', 'sb-omega-body');
}

function renderMatchEnd(summary: MatchEndPayload, isHost: boolean): void {
  $('end-winner-title').textContent =
    summary.winner === 'alpha'
      ? 'ALPHA TAKIMI KAZANDI!'
      : summary.winner === 'omega'
      ? 'OMEGA TAKIMI KAZANDI!'
      : 'BERABERLİK!';
  $('end-reason').textContent = summary.reason;
  $('end-alpha-score').textContent = String(summary.scores.alpha);
  $('end-omega-score').textContent = String(summary.scores.omega);

  const sorted = [...summary.players].sort((a, b) => b.score - a.score || b.kills - a.kills);
  const rows = sorted
    .map(
      (p, i) => `
      <tr>
        <td>#${i + 1}</td>
        <td class="${p.team === 'alpha' ? 'alpha-text' : 'omega-text'}">${escapeHtml(p.nickname)}${p.isBot ? ' [BOT]' : ''}</td>
        <td>${p.team.toUpperCase()}</td>
        <td>${p.kills}</td>
        <td>${p.deaths}</td>
        <td><strong>${p.score}</strong></td>
      </tr>
    `
    )
    .join('');

  $('end-table-wrap').innerHTML = `
    <table>
      <thead><tr><th>Sıra</th><th>Oyuncu</th><th>Takım</th><th>K</th><th>D</th><th>Skor</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  $('btn-end-lobby').classList.toggle('hidden', !isHost);
  showScreen('end');
}

async function bootstrap(): Promise<void> {
  initNickname();
  populateMapSelects();
  const minimap = new Minimap($<HTMLCanvasElement>('minimap-canvas'));
  let latestSnap: GameSnapshot | null = null;
  let engine!: GameEngine;
  let touchControls!: TouchControls;

  bindFullscreenButtons();

  const updateRotateHint = () => {
    const isPortrait = window.innerHeight > window.innerWidth * 1.05;
    const show =
      isMobileOrTouchDevice() &&
      currentRoom?.status === 'playing' &&
      isPortrait;
    $('rotate-hint').classList.toggle('hidden', !show);
  };
  window.addEventListener('resize', updateRotateHint);
  window.addEventListener('orientationchange', updateRotateHint);

  const net = new NetworkClient({
    onConnect: async () => {
      $('conn-badge').textContent = '● Çevrimiçi (Sunucuya Bağlı)';
      const rooms = await net.listRooms();
      renderPublicRooms(rooms, joinById);
    },
    onDisconnect: () => {
      $('conn-badge').textContent = '○ Bağlantı koptu, yeniden deneniyor...';
    },
    onRoomsUpdated: (rooms) => {
      if (!currentRoom) renderPublicRooms(rooms, joinById);
    },
    onRoomState: (state) => {
      const prevStatus = currentRoom?.status;
      currentRoom = state;

      if (state.status === 'lobby') {
        engine.setMap(state.settings.mapId);
        engine.setMatchActive(false, 'alpha', myLoadout, state.settings.mapId);
        touchControls.setMatchPlaying(false);
        updateRotateHint();
        renderLobby(state, net, engine.assets?.weaponThumbnails);
        showScreen('lobby');
      } else if (state.status === 'playing') {
        const me = state.players.find((p) => p.id === net.myId);
        if (prevStatus !== 'playing') {
          engine.setMatchActive(true, me?.team || 'alpha', me?.loadout || myLoadout, state.settings.mapId);
          touchControls.setMatchPlaying(true);
          updateRotateHint();
          $('hud-room-code').textContent = `ID: ${state.roomId}`;
          showScreen('game');
        } else if (me) {
          engine.controller.setLoadout(me.loadout);
        }
        if (scoreboardOpen) renderScoreboard(state, latestSnap, net);
      }
    },
    onKicked: (data) => {
      currentRoom = null;
      latestSnap = null;
      touchControls.setMatchPlaying(false);
      updateRotateHint();
      engine.setMatchActive(false, 'alpha', myLoadout);
      showScreen('home');
      showToast(data.reason, true);
      net.listRooms().then((r) => renderPublicRooms(r, joinById));
    },
    onMatchStarted: (state) => {
      currentRoom = state;
      const me = state.players.find((p) => p.id === net.myId);
      $('kill-feed').innerHTML = '';
      $('hud-room-code').textContent = `ID: ${state.roomId}`;
      engine.setMatchActive(true, me?.team || 'alpha', me?.loadout || myLoadout, state.settings.mapId);
      touchControls.setMatchPlaying(true);
      updateRotateHint();
      engine.sound.playBannerCue(true);
      myCanBuyWeapon = true;
      myBuyTimeLeftSec = 10;
      showScreen('game');
      openWeaponShop(`${getMap(state.settings.mapId).name} — Doğuş alanında 10 sn içinde silahını seç!`, true);
    },
    onMatchEnded: (summary) => {
      weaponShopOpen = false;
      scoreboardOpen = false;
      $('weapon-shop-overlay').classList.remove('visible');
      $('scoreboard-overlay').classList.add('hidden');
      touchControls.setMatchPlaying(false);
      updateRotateHint();
      engine.setMatchActive(false, 'alpha', myLoadout);
      const myTeam = currentRoom?.players.find((p) => p.id === net.myId)?.team;
      engine.sound.playBannerCue(summary.winner === myTeam);
      renderMatchEnd(summary, currentRoom?.hostId === net.myId);
    },
    onSnapshot: (snap) => {
      latestSnap = snap;
      engine.applySnapshot(snap);
      if (scoreboardOpen && currentRoom) {
        renderScoreboard(currentRoom, snap, net);
      }
    },
    onShot: (shot) => {
      engine.handleShotBroadcast(shot);
    },
    onGrenadeExplode: (blast) => {
      engine.handleGrenadeExplode(blast);
    },
    onHitConfirm: (hit) => {
      engine.sound.playHitmarker(hit.headshot, hit.killed);
      const hm = $('hitmarker');
      hm.className = `hitmarker show ${hit.killed ? 'kill' : hit.headshot ? 'headshot' : ''}`;
      if (hitmarkerTimeout !== null) clearTimeout(hitmarkerTimeout);
      hitmarkerTimeout = window.setTimeout(() => {
        hm.className = 'hitmarker';
      }, 130);
    },
    onDamage: (dmg) => {
      engine.sound.playDamage();
      spawnDamageIndicator(dmg.attackerPos, dmg.damage, dmg.headshot);
      const vig = $('damage-vignette');
      vig.classList.add('flash');
      if (damageTimeout !== null) clearTimeout(damageTimeout);
      damageTimeout = window.setTimeout(() => vig.classList.remove('flash'), 220);
    },
    onKill: (entry) => {
      pushKillFeed(entry);
      if (entry.victimId === net.myId) {
        lastDeathInfo = entry;
        engine.setLastKiller(entry.killerId);
      }
    },
    onRespawn: (data) => {
      lastDeathInfo = null;
      myCanBuyWeapon = true;
      myBuyTimeLeftSec = 10;
      engine.applyRespawn(data);
      if (currentRoom?.status === 'playing') {
        openWeaponShop('Yeniden Doğdun — Doğuş alanında 10 sn içinde silahını seçebilirsin!', true);
      }
    },
    onLoadoutApplied: (data) => {
      myLoadout = { ...data.loadout };
      syncPauseLoadoutSelects();
      if (data.immediate) {
        engine.controller.applyImmediateLoadout(data.loadout, data.weaponId, data.ammo);
        engine.viewModel?.setWeapon(data.weaponId);
        engine.sound.playEmptyClick();
        showToast(`Silah kuşanıldı: ${WEAPONS[data.weaponId].name} (${data.ammo} mermi)`);
      }
      if (weaponShopOpen) renderWeaponShop();
    },
    onLoadoutDenied: (data) => {
      showToast(data.reason, true);
      if (weaponShopOpen) closeWeaponShop(true);
    },
    onRoundStart: (d) => {
      engine.sound.playBannerCue(true);
      showCenterBanner(`TUR ${d.roundNumber} — HAZIRLIK (${Math.ceil(d.prepSec)}s)`, 3000);
    },
    onRoundLive: (d) => {
      showCenterBanner(`TUR ${d.roundNumber} BAŞLADI!`, 1600);
    },
    onRoundEnd: (d) => {
      const label =
        d.winner === 'alpha'
          ? 'ALPHA TURU KAZANDI!'
          : d.winner === 'omega'
          ? 'OMEGA TURU KAZANDI!'
          : 'TUR BERABERE!';
      showCenterBanner(`${label} (${d.scores.alpha} - ${d.scores.omega})`, 3200);
    },
    onPing: (ms) => {
      $('hud-ping').textContent = `${ms} ms`;
    },
  });

  engine = new GameEngine($('game-canvas-container'), net);

  touchControls = new TouchControls(engine.controller, {
    onOpenShop: () => openWeaponShop(),
    onPickupWeapon: () => net.sendPickupWeapon(),
    onTogglePause: () => {
      if (currentRoom?.status !== 'playing') return;
      const pauseEl = $('pause-overlay');
      const willOpen = !pauseEl.classList.contains('visible');
      if (willOpen) {
        engine.controller.exitPointerLock();
        pauseEl.classList.add('visible');
      } else {
        pauseEl.classList.remove('visible');
        engine.controller.requestPointerLock(touchControls.isEnabled());
      }
    },
    onToggleScoreboard: () => {
      toggleScoreboard();
    },
    onEditorClosed: () => {
      if (currentRoom?.status === 'playing') {
        $('pause-overlay').classList.add('visible');
      }
      showToast('Mobil buton düzeni güncellendi!');
    },
  });

  const syncMobileToggleUI = () => {
    const chk = $<HTMLInputElement>('mobile-controls-toggle');
    chk.checked = touchControls.isEnabled();
    document.body.classList.toggle('mobile-hud-on', touchControls.isEnabled());
  };
  syncMobileToggleUI();

  $<HTMLInputElement>('mobile-controls-toggle').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    touchControls.setEnabled(on);
    syncMobileToggleUI();
  });

  $('btn-edit-hud').addEventListener('click', () => {
    $('pause-overlay').classList.remove('visible');
    touchControls.enterEditMode();
    syncMobileToggleUI();
  });

  engine.onPointerLockChange = (locked) => {
    if (currentRoom?.status === 'playing') {
      if (locked) {
        weaponShopOpen = false;
        scoreboardOpen = false;
        $('weapon-shop-overlay').classList.remove('visible');
        $('scoreboard-overlay').classList.add('hidden');
        $('pause-overlay').classList.remove('visible');
      } else if (!weaponShopOpen && !scoreboardOpen && !touchControls.isEditing()) {
        $('pause-overlay').classList.add('visible');
      }
    }
  };

  function openScoreboard(): void {
    if (!currentRoom || currentRoom.status !== 'playing') return;
    scoreboardOpen = true;
    weaponShopOpen = false;
    $('weapon-shop-overlay').classList.remove('visible');
    $('pause-overlay').classList.remove('visible');
    engine.controller.exitPointerLock();
    renderScoreboard(currentRoom, latestSnap, net);
    $('scoreboard-overlay').classList.remove('hidden');
  }

  function closeScoreboard(resumePlay = true): void {
    if (!scoreboardOpen) return;
    scoreboardOpen = false;
    $('scoreboard-overlay').classList.add('hidden');
    if (resumePlay && currentRoom?.status === 'playing') {
      engine.controller.requestPointerLock(touchControls.isEnabled());
    }
  }

  function toggleScoreboard(): void {
    if (scoreboardOpen) closeScoreboard(true);
    else openScoreboard();
  }

  function renderWeaponShop(): void {
    const primWrap = $('weapon-shop-primary');
    const secWrap = $('weapon-shop-secondary');
    primWrap.innerHTML = '';
    secWrap.innerHTML = '';

    const buildCard = (w: (typeof PRIMARY_WEAPONS)[number], selected: boolean, onSelect: () => void) => {
      const btn = document.createElement('button');
      btn.className = `shop-weapon-btn ${selected ? 'selected' : ''}`;
      const hsDmg = Math.round(w.damage * w.headshotMultiplier);
      const dmgLabel = w.pellets > 1 ? `${w.pellets}x${w.damage}` : `${w.damage}`;
      const imgUrl = engine.assets?.weaponThumbnails.get(w.id);
      btn.innerHTML = `
        <div class="shop-w-top">
          <span class="shop-w-name">${w.name}</span>
          <span class="shop-w-cat">${w.category}</span>
        </div>
        <div class="shop-w-preview">
          ${imgUrl ? `<img class="shop-weapon-img" src="${imgUrl}" alt="${w.name}" />` : ''}
        </div>
        <div class="shop-w-desc">${w.description}</div>
        <div class="shop-w-stats">
          <span>HASAR: <b>${dmgLabel}</b></span>
          <span>KAFA: <b>${w.pellets > 1 ? `${w.pellets}x${hsDmg}` : hsDmg}</b></span>
          <span>ŞARJÖR: <b>${w.magSize}</b></span>
          <span>HIZ: <b>${w.fireRateRpm} RPM</b></span>
        </div>
      `;
      btn.addEventListener('click', onSelect);
      return btn;
    };

    for (const w of PRIMARY_WEAPONS) {
      primWrap.appendChild(
        buildCard(w, myLoadout.primary === w.id, () => {
          myLoadout.primary = w.id;
          net.updateLoadout({ primary: w.id });
          renderWeaponShop();
          syncPauseLoadoutSelects();
        })
      );
    }

    for (const w of SECONDARY_WEAPONS) {
      secWrap.appendChild(
        buildCard(w, myLoadout.secondary === w.id, () => {
          myLoadout.secondary = w.id;
          net.updateLoadout({ secondary: w.id });
          renderWeaponShop();
          syncPauseLoadoutSelects();
        })
      );
    }
  }

  function openWeaponShop(subtitle?: string, forceAllow = false): void {
    if (currentRoom?.status !== 'playing') return;
    if (!forceAllow && !myCanBuyWeapon) {
      showToast('Silah seçimi sadece doğuş alanında ve ilk 10 saniye içinde yapılabilir!', true);
      return;
    }
    weaponShopOpen = true;
    engine.controller.exitPointerLock();
    $('pause-overlay').classList.remove('visible');
    $('scoreboard-overlay').classList.add('hidden');
    if (subtitle) {
      $('shop-subtitle').textContent = subtitle;
    } else {
      $('shop-subtitle').textContent = `Doğuş alanında kalan silah seçim süresi: ${myBuyTimeLeftSec} sn`;
    }
    renderWeaponShop();
    $('weapon-shop-overlay').classList.add('visible');
  }

  function closeWeaponShop(resumePlay = true): void {
    if (!weaponShopOpen) return;
    weaponShopOpen = false;
    $('weapon-shop-overlay').classList.remove('visible');
    if (resumePlay && currentRoom?.status === 'playing') {
      if (touchControls.isEnabled()) {
        enterFullscreen().catch(() => {});
      }
      engine.controller.requestPointerLock(touchControls.isEnabled());
    }
  }

  let lastHudTeam: TeamId | '' = '';
  let lastHudWeaponThumbId: WeaponId | '' = '';

  engine.onHudUpdate = (local: LocalPlayerState, snap: GameSnapshot | null) => {
    const myTeam: TeamId =
      snap?.players.find((p) => p.id === net.myId)?.team ||
      currentRoom?.players.find((p) => p.id === net.myId)?.team ||
      'alpha';

    // Team Emblem Badge (Alpha vs Omega)
    if (myTeam !== lastHudTeam) {
      lastHudTeam = myTeam;
      const badge = $('hud-team-badge');
      if (badge) {
        badge.classList.toggle('alpha', myTeam === 'alpha');
        badge.classList.toggle('omega', myTeam === 'omega');
      }
      const glyph = document.getElementById('hud-team-glyph');
      if (glyph) {
        glyph.setAttribute(
          'd',
          myTeam === 'alpha'
            ? 'M18 9 L26 25 L22 25 L20.2 21 L15.8 21 L14 25 L10 25 Z M18 14.5 L16.6 18 L19.4 18 Z'
            : 'M18 10 A7.5 7.5 0 1 1 17.99 10 Z M18 13.5 A4 4 0 1 0 18.01 13.5 Z M11 24 H15.5 V26.5 H11 Z M20.5 24 H25 V26.5 H20.5 Z'
        );
      }
    }

    // Health (Cardless: Team Badge + RED HP Bar + Bold HP Number on Right)
    const hp = Math.max(0, Math.round(local.hp));
    const hpNumEl = $('hud-hp-num');
    hpNumEl.textContent = String(hp);
    hpNumEl.classList.toggle('low', hp <= 30);
    const hpBar = $('hud-hp-bar');
    hpBar.style.width = `${hp}%`;
    hpBar.classList.toggle('low', hp <= 30);

    // Weapon & Ammo (Cardless: Ammo on LEFT + Weapon Silhouette on RIGHT)
    const wDef = WEAPONS[local.weaponId];
    $('hud-weapon-name').textContent = wDef.shortName;
    const isKnife = local.weaponId === 'knife';
    const ammoCurrEl = $('hud-ammo-curr');
    ammoCurrEl.textContent = isKnife ? '∞' : String(local.ammo);
    ammoCurrEl.classList.toggle('low', !isKnife && local.ammo <= Math.max(2, Math.floor(local.maxAmmo * 0.2)));
    const ammoMaxEl = $('hud-ammo-max');
    if (ammoMaxEl.parentElement) {
      ammoMaxEl.parentElement.classList.toggle('hidden', isKnife);
    }
    ammoMaxEl.textContent = String(local.maxAmmo);

    if (local.weaponId !== lastHudWeaponThumbId) {
      const wImg = $<HTMLImageElement>('hud-weapon-img');
      const thumb = engine.assets?.weaponThumbnails.get(local.weaponId);
      if (wImg) {
        if (thumb) {
          wImg.src = thumb;
          wImg.classList.remove('hidden');
          lastHudWeaponThumbId = local.weaponId;
        } else {
          wImg.classList.add('hidden');
          if (engine.assets?.weaponThumbnails.size) {
            lastHudWeaponThumbId = local.weaponId;
          }
        }
      }
    }

    const reloadWrap = $('hud-reload-wrap');
    reloadWrap.classList.toggle('hidden', !local.isReloading);
    if (local.isReloading) {
      $('hud-reload-bar').style.width = `${Math.round(local.reloadProgress * 100)}%`;
    }

    const pDef = WEAPONS[engine.controller.loadout.primary];
    const sDef = WEAPONS[engine.controller.loadout.secondary];
    const slot1 = $('hud-slot-1');
    const slot2 = $('hud-slot-2');
    slot1.textContent = `1 · ${pDef.shortName}`;
    slot2.textContent = `2 · ${sDef.shortName}`;
    slot1.classList.toggle('active', local.weaponId === pDef.id);
    slot2.classList.toggle('active', local.weaponId === sDef.id);

    // Crosshair expansion & Sniper Scope
    const showScope = Boolean(local.isAds && wDef.isSniperScope);
    $('sniper-scope').classList.toggle('hidden', !showScope);
    const ch = $('crosshair');
    ch.classList.toggle('hidden', showScope || !local.alive);
    const gap = local.isAds ? 3 : local.isSprinting ? 14 : local.isMoving ? 9 : 6;
    ch.style.setProperty('--gap', `${gap}px`);

    // Scores, Timer & Zones
    if (snap) {
      $('hud-alpha-score').textContent = String(snap.scores.alpha);
      $('hud-omega-score').textContent = String(snap.scores.omega);
      $('hud-timer').textContent = formatTime(snap.timeRemainingSec);
      $('hud-mode-badge').textContent =
        snap.mode === 'bomb'
          ? `BOMBA İMHA · TUR ${snap.roundNumber}`
          : snap.mode === 'tdm'
            ? 'DEATHMATCH · ÖLÜM MAÇI'
            : `5v5 TAKTİKSEL · TUR ${snap.roundNumber}`;

      $('hud-zones').classList.add('hidden');

      // Grenade HUD counter, Armor/Kit/Money pills & 10s Spawn-Zone Buy Window sync
      const meSnap = snap.players.find((p) => p.id === net.myId);
      if (meSnap) {
        const armorEl = $('hud-armor-pill');
        if (armorEl) {
          const armorVal = meSnap.armor ?? 0;
          armorEl.classList.toggle('hidden', armorVal <= 0);
          if (armorVal > 0) {
            armorEl.textContent = `ZIRH ${armorVal}${meSnap.hasHelmet ? '+K' : ''}`;
          }
        }
        const kitEl = $('hud-kit-pill');
        if (kitEl) {
          kitEl.classList.toggle('hidden', !(meSnap.hasDefuseKit && snap.mode === 'bomb'));
        }
        const moneyEl = $('hud-money-pill');
        if (moneyEl) {
          const hasMoney = typeof meSnap.money === 'number';
          moneyEl.classList.toggle('hidden', !hasMoney);
          if (hasMoney) {
            moneyEl.textContent = `$${meSnap.money}`;
          }
        }

        const gPill = $('hud-grenade-pill');
        gPill.textContent = `G · BOMBA (${meSnap.grenades})`;
        gPill.classList.toggle('empty', meSnap.grenades <= 0);

        myCanBuyWeapon = meSnap.canBuyWeapon;
        myBuyTimeLeftSec = meSnap.buyTimeLeftSec;

        const shopPill = $('hud-shop-pill');
        if (myCanBuyWeapon) {
          shopPill.textContent = `B · Silah Seç (${myBuyTimeLeftSec}s)`;
          shopPill.classList.remove('locked');
        } else {
          shopPill.textContent = 'B · Kilitli';
          shopPill.classList.add('locked');
        }

        const pSel = $<HTMLSelectElement>('pause-primary-select');
        const sSel = $<HTMLSelectElement>('pause-secondary-select');
        pSel.disabled = !myCanBuyWeapon;
        sSel.disabled = !myCanBuyWeapon;
        $<HTMLButtonElement>('btn-pause-shop').disabled = !myCanBuyWeapon;

        if (weaponShopOpen) {
          if (!myCanBuyWeapon) {
            closeWeaponShop(true);
            showToast('Silah seçim süresi doldu veya doğuş alanından çıktınız!', true);
          } else {
            $('shop-subtitle').textContent = `Doğuş alanında kalan silah seçim süresi: ${myBuyTimeLeftSec} sn`;
          }
        }
      }

      // Dropped Weapon Pickup Preview Card ([F] Desktop / Directly Above Mobile Pickup Button)
      const pickupEl = $('pickup-prompt');
      let nearest = null as (NonNullable<typeof snap.droppedWeapons>[number]) | null;
      if (local.alive && snap.droppedWeapons && snap.droppedWeapons.length > 0) {
        let bestD2 = 2.6 * 2.6;
        for (const dw of snap.droppedWeapons) {
          const dy = Math.abs((dw.y ?? local.pos.y) - local.pos.y);
          if (dy > 2.2) continue;
          const dx = dw.x - local.pos.x;
          const dz = dw.z - local.pos.z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= bestD2) {
            bestD2 = d2;
            nearest = dw;
          }
        }
      }
      touchControls.setPickupAvailable(Boolean(nearest));
      if (nearest) {
        const wDef = WEAPONS[nearest.weaponId];
        const thumb = engine.assets?.weaponThumbnails.get(nearest.weaponId);
        const imgEl = $<HTMLImageElement>('pickup-weapon-img');
        if (thumb) {
          if (imgEl.src !== thumb) imgEl.src = thumb;
          imgEl.classList.remove('hidden');
        } else {
          imgEl.classList.add('hidden');
        }
        const keyBadge = $('pickup-key-badge');
        keyBadge.textContent = touchControls.isEnabled() ? 'AL' : '[F]';
        $('pickup-weapon-name').textContent = touchControls.isEnabled()
          ? wDef.shortName
          : `${wDef.name} AL`;
        $('pickup-weapon-ammo').textContent = `${nearest.ammo}/${wDef.magSize}`;

        const mobileRect = touchControls.isEnabled() ? touchControls.getPickupButtonRect() : null;
        if (mobileRect) {
          pickupEl.classList.add('above-mobile-btn');
          pickupEl.style.left = `${mobileRect.left + mobileRect.width / 2}px`;
          pickupEl.style.top = `${Math.max(110, mobileRect.top - 10)}px`;
        } else {
          pickupEl.classList.remove('above-mobile-btn');
          pickupEl.style.left = '';
          pickupEl.style.top = '';
        }
        pickupEl.classList.remove('hidden');
      } else {
        pickupEl.classList.add('hidden');
      }

      // Death / Killer Info overlay
      const deathEl = $('death-overlay');
      if (meSnap && !meSnap.alive) {
        deathEl.classList.remove('hidden');
        if (lastDeathInfo) {
          const killerSnap = snap.players.find((p) => p.id === lastDeathInfo!.killerId);
          const isGrenade = lastDeathInfo.weaponId === 'grenade';
          const isC4 = lastDeathInfo.weaponId === 'c4';
          const wDef = isGrenade || isC4 ? null : WEAPONS[lastDeathInfo.weaponId];
          const wImg = $<HTMLImageElement>('death-weapon-img');
          const thumb =
            isGrenade || isC4
              ? undefined
              : engine.assets?.weaponThumbnails.get(lastDeathInfo.weaponId);

          $('death-title').textContent = lastDeathInfo.killerName;
          $('death-hs-badge').classList.toggle('hidden', !lastDeathInfo.headshot);
          $('death-weapon-name').textContent = isGrenade
            ? 'EL BOMBASI [G]'
            : isC4
            ? 'C4 PATLAMA'
            : wDef
            ? wDef.name
            : lastDeathInfo.weaponId;
          if (thumb) {
            wImg.src = thumb;
            wImg.classList.remove('hidden');
          } else {
            wImg.classList.add('hidden');
          }
          $('death-killer-hp').textContent = killerSnap
            ? killerSnap.alive
              ? `Kalan Can: ${Math.round(killerSnap.hp)} HP`
              : 'Rakip Elendi'
            : '';
        } else {
          $('death-title').textContent = 'ELENDİNİZ';
          $('death-hs-badge').classList.add('hidden');
          $('death-weapon-img').classList.add('hidden');
          $('death-weapon-name').textContent = '';
          $('death-killer-hp').textContent = '';
        }
        $('death-sub').textContent =
          'Rakip gösteriliyor — ardından takım arkadaşı izlenecek';
      } else {
        deathEl.classList.add('hidden');
      }
    }

    // 360° Directional Damage Indicators (tracks live player yaw)
    updateDamageIndicators(local.pos, local.yaw);

    // Minimap & Live Region Callout
    const activeMapId = snap?.mapId || engine.currentMapId;
    minimap.render(local.pos, local.yaw, myTeam, net.myId, snap, activeMapId);
    const region = getRegionAt(local.pos, activeMapId);
    $('hud-region-name').textContent = region
      ? `BÖLGE · ${region.name}`
      : `HARİTA · ${getMap(activeMapId).name.toUpperCase()}`;
  };

  // Helper to join room by ID
  async function joinById(roomId: string): Promise<void> {
    const clean = roomId.trim().toUpperCase();
    if (!clean) {
      showToast('Lütfen bir Oda ID girin.', true);
      return;
    }
    const res = await net.joinRoom(clean, getNickname());
    if (!res.ok) {
      showToast(res.error || 'Odaya katılınamadı.', true);
      return;
    }
    if (res.state) {
      currentRoom = res.state;
      engine.setMap(res.state.settings.mapId);
      if (res.state.status === 'playing') {
        const me = res.state.players.find((p) => p.id === net.myId);
        engine.setMatchActive(true, me?.team || 'alpha', me?.loadout || myLoadout, res.state.settings.mapId);
        $('hud-room-code').textContent = `ID: ${res.state.roomId}`;
        showScreen('game');
      } else {
        renderLobby(res.state, net, engine.assets?.weaponThumbnails);
        showScreen('lobby');
      }
    }
  }

  // Keep map selection cleanly inside Create Room without swapping the static menu backdrop
  const selectCreateMap = (mapId: MapId) => {
    const sel = $<HTMLSelectElement>('create-map');
    if (sel) sel.value = mapId;
    syncCreateMapCards(mapId);
    syncModeSelectForMap($<HTMLSelectElement>('create-mode'), mapId);
  };
  renderCreateMapCards(selectCreateMap);
  syncModeSelectForMap($<HTMLSelectElement>('create-mode'), ($<HTMLSelectElement>('create-map')?.value || 'de_dust2') as MapId);
  $<HTMLSelectElement>('create-map').addEventListener('change', (e) => {
    const mapId = (e.target as HTMLSelectElement).value as MapId;
    syncCreateMapCards(mapId);
    syncModeSelectForMap($<HTMLSelectElement>('create-mode'), mapId);
  });

  // Wire Home Buttons
  $('btn-create-room').addEventListener('click', async () => {
    const roomName = $<HTMLInputElement>('create-room-name').value.trim();
    const mapId = $<HTMLSelectElement>('create-map').value as MapId;
    const mode = $<HTMLSelectElement>('create-mode').value as GameMode;
    const isPublic = $<HTMLSelectElement>('create-visibility').value === 'public';
    const res = await net.createRoom(getNickname(), { roomName, mode, mapId, isPublic });
    if (!res.ok) {
      showToast(res.error || 'Oda kurulamadı.', true);
      return;
    }
    if (res.state) {
      currentRoom = res.state;
      engine.setMap(res.state.settings.mapId);
      renderLobby(res.state, net, engine.assets?.weaponThumbnails);
      showScreen('lobby');
      showToast(`Oda kuruldu! Oda ID: ${res.state.roomId}`);
    }
  });

  $('btn-join-room').addEventListener('click', () => {
    joinById($<HTMLInputElement>('join-room-id').value);
  });

  $<HTMLInputElement>('join-room-id').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinById($<HTMLInputElement>('join-room-id').value);
  });

  $('btn-refresh-rooms').addEventListener('click', async () => {
    const rooms = await net.listRooms();
    renderPublicRooms(rooms, joinById);
  });

  // Wire Lobby Buttons
  $('btn-copy-id').addEventListener('click', async () => {
    if (!currentRoom) return;
    try {
      await navigator.clipboard.writeText(currentRoom.roomId);
      showToast(`Oda ID kopyalandı: ${currentRoom.roomId}`);
    } catch {
      showToast(`Oda ID: ${currentRoom.roomId}`);
    }
  });

  $('btn-copy-link').addEventListener('click', async () => {
    if (!currentRoom) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${currentRoom.roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Davet linki panoya kopyalandı!');
    } catch {
      showToast(url);
    }
  });

  const handleLeaveRoom = async () => {
    await net.leaveRoom();
    currentRoom = null;
    latestSnap = null;
    scoreboardOpen = false;
    touchControls.setMatchPlaying(false);
    updateRotateHint();
    engine.setMatchActive(false, 'alpha', myLoadout);
    showScreen('home');
    const rooms = await net.listRooms();
    renderPublicRooms(rooms, joinById);
  };

  $('btn-leave-room').addEventListener('click', handleLeaveRoom);
  $('btn-pause-leave').addEventListener('click', handleLeaveRoom);
  $('btn-end-leave').addEventListener('click', handleLeaveRoom);

  $('btn-join-alpha').addEventListener('click', async () => {
    const res = await net.switchTeam('alpha');
    if (!res.ok && res.error) showToast(res.error, true);
  });
  $('btn-join-omega').addEventListener('click', async () => {
    const res = await net.switchTeam('omega');
    if (!res.ok && res.error) showToast(res.error, true);
  });
  $('btn-pause-alpha').addEventListener('click', async () => {
    const res = await net.switchTeam('alpha');
    if (!res.ok && res.error) showToast(res.error, true);
    else showToast('Alpha takımına geçildi.');
  });
  $('btn-pause-omega').addEventListener('click', async () => {
    const res = await net.switchTeam('omega');
    if (!res.ok && res.error) showToast(res.error, true);
    else showToast('Omega takımına geçildi.');
  });

  $('btn-bot-alpha').addEventListener('click', async () => {
    const res = await net.addBot('alpha');
    if (!res.ok && res.error) showToast(res.error, true);
  });
  $('btn-bot-omega').addEventListener('click', async () => {
    const res = await net.addBot('omega');
    if (!res.ok && res.error) showToast(res.error, true);
  });

  $('btn-fill-bots').addEventListener('click', async () => {
    if (!currentRoom) return;
    const cap = currentRoom.settings.maxPerTeam * 2;
    const needed = cap - currentRoom.players.length;
    for (let i = 0; i < needed; i++) {
      await net.addBot();
    }
  });

  $('btn-clear-bots').addEventListener('click', async () => {
    if (!currentRoom) return;
    const bots = currentRoom.players.filter((p) => p.isBot);
    for (const b of bots) {
      await net.removeBot(b.id);
    }
  });

  $<HTMLSelectElement>('lobby-map-select').addEventListener('change', async (e) => {
    const mapId = (e.target as HTMLSelectElement).value as MapId;
    const mode = syncModeSelectForMap($<HTMLSelectElement>('lobby-mode-select'), mapId);
    await net.updateSettings({ mapId, mode });
  });
  $<HTMLSelectElement>('lobby-mode-select').addEventListener('change', async (e) => {
    const mode = (e.target as HTMLSelectElement).value as GameMode;
    await net.updateSettings({ mode });
  });
  $<HTMLInputElement>('lobby-score-limit').addEventListener('change', async (e) => {
    const scoreLimit = Number((e.target as HTMLInputElement).value);
    if (scoreLimit > 0) await net.updateSettings({ scoreLimit });
  });
  $<HTMLInputElement>('lobby-time-limit').addEventListener('change', async (e) => {
    const timeLimitSec = Number((e.target as HTMLInputElement).value);
    if (timeLimitSec >= 30) await net.updateSettings({ timeLimitSec });
  });

  $('btn-start-match').addEventListener('click', async () => {
    const res = await net.startMatch();
    if (!res.ok && res.error) showToast(res.error, true);
  });

  const handleReturnLobby = async () => {
    const res = await net.returnToLobby();
    if (!res.ok && res.error) showToast(res.error, true);
  };
  $('btn-pause-lobby').addEventListener('click', handleReturnLobby);
  $('btn-end-lobby').addEventListener('click', handleReturnLobby);

  // Pause & Weapon Shop overlay controls
  $('btn-resume-play').addEventListener('click', () => {
    if (touchControls.isEnabled()) {
      enterFullscreen().catch(() => {});
    }
    engine.controller.requestPointerLock(touchControls.isEnabled());
  });

  $('btn-pause-shop').addEventListener('click', () => {
    openWeaponShop();
  });

  $('btn-shop-confirm').addEventListener('click', () => {
    closeWeaponShop(true);
  });

  $('btn-sb-close').addEventListener('click', () => {
    closeScoreboard(true);
  });

  // Mobile-friendly tap on pickup prompt triggers weapon pickup
  $('pickup-prompt').addEventListener('click', () => {
    net.sendPickupWeapon();
  });

  $<HTMLInputElement>('sens-slider').addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    $('sens-val').textContent = v.toFixed(1);
    engine.controller.sensitivity = v * 0.001;
  });

  $<HTMLInputElement>('vol-slider').addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    $('vol-val').textContent = `${v}%`;
    engine.sound.volume = v / 100;
  });

  $<HTMLSelectElement>('pause-primary-select').addEventListener('change', (e) => {
    const id = (e.target as HTMLSelectElement).value as WeaponId;
    myLoadout.primary = id;
    net.updateLoadout({ primary: id });
    showToast(`Ana silah güncellendi: ${WEAPONS[id].name}`);
  });
  $<HTMLSelectElement>('pause-secondary-select').addEventListener('change', (e) => {
    const id = (e.target as HTMLSelectElement).value as WeaponId;
    myLoadout.secondary = id;
    net.updateLoadout({ secondary: id });
    showToast(`İkincil silah güncellendi: ${WEAPONS[id].name}`);
  });

  // TAB Scoreboard (Persistent Toggle with Free Cursor) & B Weapon Shop keybinds
  window.addEventListener('keydown', (e) => {
    if (currentRoom?.status !== 'playing') return;

    if (e.code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) {
        toggleScoreboard();
      }
      return;
    }

    if (e.code === 'Escape' && scoreboardOpen) {
      e.preventDefault();
      closeScoreboard(false);
      $('pause-overlay').classList.add('visible');
      return;
    }

    if (e.code === 'KeyB') {
      e.preventDefault();
      if (scoreboardOpen) closeScoreboard(false);
      if (weaponShopOpen) {
        closeWeaponShop(true);
      } else {
        openWeaponShop();
      }
      return;
    }

    if ((e.code === 'Enter' || e.code === 'Escape') && weaponShopOpen) {
      e.preventDefault();
      closeWeaponShop(e.code === 'Enter');
      if (e.code === 'Escape') {
        $('pause-overlay').classList.add('visible');
      }
      return;
    }
  });

  // Wire first-visit Fullscreen Offer modal
  const characterShowcase = new CharacterShowcaseModal();
  document.getElementById('btn-open-characters')?.addEventListener('click', () => {
    characterShowcase.open('ct_1');
  });

  const fsPrompt = $('fullscreen-prompt-overlay');
  $('btn-fs-accept').addEventListener('click', async () => {
    await enterFullscreen();
    fsPrompt.classList.remove('visible');
  });
  $('btn-fs-skip').addEventListener('click', () => {
    fsPrompt.classList.remove('visible');
  });

  // Load all 3D assets (11 + 12 + 13 + 14)
  try {
    await engine.initAssets((pct, label) => {
      $('loading-bar').style.width = `${pct}%`;
      $('loading-pct').textContent = `${pct}%`;
      $('loading-label').textContent = label;
    });
    syncPauseLoadoutSelects();
    showScreen('home');

    // Offer fullscreen cleanly on first page open if not already fullscreen
    if (!isFullscreenActive()) {
      fsPrompt.classList.add('visible');
    }

    // Auto-fill Room ID from ?room=XXXXXX invite link
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      $<HTMLInputElement>('join-room-id').value = roomParam.toUpperCase();
      showToast(`Davet Oda ID hazır: ${roomParam.toUpperCase()} — "ODAYA GİR" butonuna tıklayın.`);
    }
  } catch (err) {
    console.error('Asset yükleme hatası:', err);
    $('loading-label').textContent = 'Asset yüklenirken hata oluştu. Konsolu kontrol edin.';
  }
}

bootstrap();
