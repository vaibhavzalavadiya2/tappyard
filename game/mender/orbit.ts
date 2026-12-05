import { clamp } from './simulation';

/** The scenery owns one look pointer. The joystick and buttons own their own pointers. */
export function bindOrbit(canvas: HTMLCanvasElement, enabled: () => boolean, signal: AbortSignal) {
  const orbit = { yaw: 0, tilt: 0 };
  const fullTurn = 2 * Math.PI;
  let drag: { id: number; x: number; y: number } | null = null;
  const options = { signal };

  function endDrag() {
    if (!drag) return;
    const id = drag.id;
    drag = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!enabled() || drag || event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }, options);
  canvas.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId || !enabled()) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    orbit.yaw = (orbit.yaw - dx / Math.max(1, canvas.clientWidth) * fullTurn) % fullTurn;
    orbit.tilt = clamp(orbit.tilt + dy / Math.max(1, canvas.clientHeight) * Math.PI, -0.24, 0.80);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }, options);
  function finish(event: PointerEvent) {
    if (drag?.id === event.pointerId) endDrag();
  }
  canvas.addEventListener('pointerup', finish, options);
  canvas.addEventListener('pointercancel', finish, options);
  canvas.addEventListener('lostpointercapture', finish, options);
  signal.addEventListener('abort', endDrag, { once: true });
  return {
    orbit, endDrag,
    reset() {
      endDrag();
      orbit.yaw = orbit.tilt = 0;
    },
  };
}
