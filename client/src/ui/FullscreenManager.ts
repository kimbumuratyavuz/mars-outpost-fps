export function isMobileOrTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return coarse || uaMobile || navigator.maxTouchPoints > 1;
}

export function isFullscreenActive(): boolean {
  const doc = document as Document & { webkitFullscreenElement?: Element };
  return Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
}

export async function lockLandscapeIfMobile(): Promise<void> {
  if (!isMobileOrTouchDevice()) return;
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (type: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Some browsers (e.g., iOS Safari) do not allow programmatic orientation lock
  }
}

export async function enterFullscreen(): Promise<boolean> {
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  try {
    if (el.requestFullscreen) {
      await el.requestFullscreen();
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    } else {
      return false;
    }
    await lockLandscapeIfMobile();
    return true;
  } catch {
    return false;
  }
}

export async function exitFullscreen(): Promise<void> {
  const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
  try {
    if (document.exitFullscreen) {
      await document.exitFullscreen();
    } else if (doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // ignore
  }
}

export async function toggleFullscreen(): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitFullscreen();
    return false;
  }
  return enterFullscreen();
}

export function bindFullscreenButtons(onToggleCallback?: (active: boolean) => void): void {
  const syncAll = () => {
    const active = isFullscreenActive();
    document.querySelectorAll<HTMLButtonElement>('[data-fullscreen-btn]').forEach((btn) => {
      const compact = btn.dataset.compact === '1';
      btn.textContent = active
        ? compact
          ? '✕'
          : '✕ TAM EKRANDAN ÇIK'
        : compact
        ? '⛶'
        : '⛶ TAM EKRAN';
      btn.title = active ? 'Tam Ekrandan Çık' : 'Tam Ekran (Mobilde Yatay)';
    });
    onToggleCallback?.(active);
  };

  document.querySelectorAll<HTMLButtonElement>('[data-fullscreen-btn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await toggleFullscreen();
      syncAll();
    });
  });

  document.addEventListener('fullscreenchange', syncAll);
  document.addEventListener('webkitfullscreenchange', syncAll);
  syncAll();
}
