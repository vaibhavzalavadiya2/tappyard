import { CanvasSky } from './canvasSky'
import type { Sky } from './scene'
import type { Flight, Point } from './match'

// The menu only needs one light canvas. Import the 3D renderer on play
// and let the flight run in CanvasSky while that chunk is in transit.
export function mountDisplay(stage: HTMLDivElement, invalidate: () => void) {
  let canvas = document.createElement('canvas')
  canvas.dataset.engine = 'canvas2d'
  stage.replaceChildren(canvas)
  let view: Sky | CanvasSky = new CanvasSky(canvas)
  let closed = false
  let loading = false
  let disabled = false
  let render3D: typeof Sky | undefined

  function release() {
    canvas.removeEventListener('webglcontextlost',fallback)
    view.dispose()
    canvas.remove()
  }

  function lightweight() {
    if (closed || view instanceof CanvasSky) return
    release()
    canvas = document.createElement('canvas')
    canvas.dataset.engine = 'canvas2d'
    stage.replaceChildren(canvas)
    view = new CanvasSky(canvas)
  }

  function fallback() {
    disabled = true
    lightweight()
    invalidate()
  }

  function upgrade() {
    if (disabled || loading || !(view instanceof CanvasSky)) return
    if (!render3D) {
      loading = true
      import('./scene').then(module => {
        render3D = module.Sky
        loading = false
      }, () => { disabled = true })
      return
    }
    const next = document.createElement('canvas')
    try {
      const context = next.getContext('webgl2',{alpha:false,antialias:false})
      if (!context || context.isContextLost()) {
        disabled = true
        return
      }
      stage.appendChild(next)
      const scene = new render3D(next,context)
      release()
      canvas = next
      view = scene
      canvas.addEventListener('webglcontextlost',fallback)
    } catch {
      next.remove()
      disabled = true
    }
  }

  const resize = () => {
    if (closed) return
    try { view.resize() }
    catch(error) {
      if (view instanceof CanvasSky) throw error
      fallback()
    }
    invalidate()
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
  observer?.observe(stage)
  window.addEventListener('resize',resize)
  return {
    steering: (aim:Point,run:Flight) => view.steering(aim,run),
    paint(t:number,selected:number,run:Flight|null,aim:Point|null) {
      if (run) upgrade()
      else lightweight()
      try { view.paint(t,selected,run,aim) }
      catch(error) {
        if (view instanceof CanvasSky) throw error
        fallback()
        view.paint(t,selected,run,aim)
      }
    },
    dispose() {
      closed = true
      observer?.disconnect()
      window.removeEventListener('resize',resize)
      release()
    },
  }
}
