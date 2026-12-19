export interface InputCallbacks {
  onHoldStart: (source: 'pointer' | 'key') => void;
  onHoldEnd: (source: 'pointer' | 'key') => void;
  onPauseToggle: () => void;
  onBlurPause: () => void;
}

/**
 * Unified one-touch input controller handling Pointer Events, Space/W/ArrowUp keyboard,
 * repeat suppression, context-menu blocking, visibility changes, and blur safety
 * so charging can never get stuck.
 */
export class InputManager {
  private readonly target: HTMLElement;
  private readonly cb: InputCallbacks;
  private activePointerId: number | null = null;
  private activeKey: string | null = null;
  private disposed = false;

  constructor(target: HTMLElement, callbacks: InputCallbacks) {
    this.target = target;
    this.cb = callbacks;

    target.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    target.addEventListener('pointerup', this.handlePointerUp);
    target.addEventListener('pointercancel', this.handlePointerCancel);
    target.addEventListener('lostpointercapture', this.handlePointerCancel);
    target.addEventListener('contextmenu', this.handleContextMenu);

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  private isInteractiveTarget(node: EventTarget | null): boolean {
    if (!(node instanceof Element)) return false;
    return Boolean(node.closest('button, a, input, [data-wb-ui="true"]'));
  }

  private handleContextMenu = (e: Event): void => {
    if (!this.isInteractiveTarget(e.target)) {
      e.preventDefault();
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.disposed) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.isInteractiveTarget(e.target)) return;
    e.preventDefault();

    if (this.activePointerId !== null) return;
    this.activePointerId = e.pointerId;
    try {
      this.target.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failure on synthetic test events
    }
    this.cb.onHoldStart('pointer');
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.activePointerId = null;
    try {
      if (this.target.hasPointerCapture(e.pointerId)) {
        this.target.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    this.cb.onHoldEnd('pointer');
  };

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.activePointerId = null;
    this.cb.onHoldEnd('pointer');
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.disposed) return;
    if (this.target.querySelector('dialog[open], [data-wb-help]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) {
        e.preventDefault();
        this.releaseAll();
        this.cb.onPauseToggle();
      }
      return;
    }

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      // Let focused buttons respond naturally to Enter/Space
      if (e.code === 'Space' && this.isInteractiveTarget(e.target)) return;
      e.preventDefault();
      if (e.repeat || this.activeKey !== null) return;
      this.activeKey = e.code;
      this.cb.onHoldStart('key');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (this.activeKey !== e.code) return;
    this.activeKey = null;
    this.cb.onHoldEnd('key');
  };

  private handleBlur = (): void => {
    this.releaseAll();
    this.cb.onBlurPause();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.releaseAll();
      this.cb.onBlurPause();
    }
  };

  public releaseAll(): void {
    const hadPointer = this.activePointerId !== null;
    const hadKey = this.activeKey !== null;
    this.activePointerId = null;
    this.activeKey = null;
    if (hadPointer) this.cb.onHoldEnd('pointer');
    if (hadKey) this.cb.onHoldEnd('key');
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.target.removeEventListener('pointerdown', this.handlePointerDown);
    this.target.removeEventListener('pointerup', this.handlePointerUp);
    this.target.removeEventListener('pointercancel', this.handlePointerCancel);
    this.target.removeEventListener('lostpointercapture', this.handlePointerCancel);
    this.target.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }
}
