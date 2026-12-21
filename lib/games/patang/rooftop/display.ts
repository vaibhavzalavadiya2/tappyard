import { CanvasSky } from './canvasSky'
import { Sky } from './scene'
import type { Flight, Point } from './match'

// Canvas context type cannot change after creation. Keep input and flight
// attached to the stage while replacing just the drawing surface.
export function mountDisplay(stage: HTMLDivElement) {
  let canvas = document.createElement('canvas')
  let view: Sky | CanvasSky
  let closed = false
  stage.replaceChildren(canvas)

  function fallback() {
    if (closed || view instanceof CanvasSky) return
    canvas.removeEventListener('webglcontextlost',fallback)
    view?.dispose()
    canvas = document.createElement('canvas')
    canvas.dataset.engine = 'canvas2d'
    stage.replaceChildren(canvas)
    view = new CanvasSky(canvas)
  }

  try {
    const context = canvas.getContext('webgl2',{
      alpha:false, antialias:!matchMedia('(pointer: coarse)').matches,
    })
    if (context && !context.isContextLost()) {
      view = new Sky(canvas,context)
      canvas.addEventListener('webglcontextlost',fallback)
    } else fallback()
  } catch {
    fallback()
  }

  const resize = () => {
    if(closed) return
    try { view.resize() }
    catch(error) {
      if (view instanceof CanvasSky) throw error
      fallback()
    }
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null
  observer?.observe(stage)
  window.addEventListener('resize',resize)
  return {
    steering: (aim:Point,run:Flight) => view.steering(aim,run),
    paint(t:number,selected:number,run:Flight|null,aim:Point|null) {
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
      canvas.removeEventListener('webglcontextlost',fallback)
      view.dispose()
      canvas.remove()
    },
  }
}
