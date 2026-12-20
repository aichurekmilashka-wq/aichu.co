import type { Visit } from "./Aichu"
import * as T from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
// A single losslessly compressed GLB split into cacheable files, in byte order.
const assets = import.meta.glob<string>("../assets/rig/part*.bin", {
  eager:true, query:"?url", import:"default"
})
const urls = Object.keys(assets).sort().map(key=>assets[key])

async function loadRig(signal:AbortSignal) {
  const parts: Blob[] = []
  let next = 0
  async function fetchPart() {
    while (next < urls.length) {
      const index = next++
      const response = await fetch(urls[index],{signal})
      if (!response.ok) throw Error("Model unavailable")
      parts[index] = await response.blob()
    }
  }
  await Promise.all(Array.from({length:4},fetchPart))
  const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip"))
  parts.length = 0
  const bytes = await new Response(stream).arrayBuffer()
  signal.throwIfAborted()
  return new GLTFLoader().parseAsync(bytes,"")
}

export async function mount(box:HTMLDivElement, signal:AbortSignal) {
  const room = box.closest<HTMLElement>(".office-scene")!
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true})
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-.36,.36,1.025,-.035,.01,8)
  camera.position.z = 3
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  let frame = 0
  signal.addEventListener("abort",()=>{
    cancelAnimationFrame(frame)
    delete box.dataset.ready
    renderer.domElement.remove()
    renderer.dispose()
  })
  const {scene:model,animations} = await loadRig(signal)
  function dispose() {
    model.traverse(mesh=>{
      if (!(mesh instanceof T.Mesh)) return
      mesh.geometry.dispose()
      if (mesh instanceof T.SkinnedMesh) mesh.skeleton.dispose()
      for (const material of [mesh.material].flat()) {
        for (const value of Object.values(material)) {
          if (value instanceof T.Texture) {
            value.image?.close?.()
            value.dispose()
          }
        }
        material.dispose()
      }
    })
  }
  if (signal.aborted) { dispose(); return }
  signal.addEventListener("abort",dispose)
  scene.add(model,new T.HemisphereLight(0xfffaf5,0xf5edeb,1.9))
  for (const [x,y,z,k] of [[2,4,4,1.75],[-2,2,-2,1.85]]) {
    const light = new T.DirectionalLight(0xfff9f4,k)
    light.position.set(x,y,z)
    scene.add(light)
  }
  const mixer = new T.AnimationMixer(model)
  const actions = Object.fromEntries(animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
  const idleAngle = .18
  model.rotation.y = idleAngle
  box.append(renderer.domElement)
  function draw() { renderer.render(scene,camera) }
  function resize() {
    renderer.setPixelRatio(Math.min(3,Math.max(2,devicePixelRatio),1600/box.clientHeight))
    renderer.setSize(box.clientWidth,box.clientHeight,false)
    draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(box)
  signal.addEventListener("abort",()=>observer.disconnect())
  renderer.domElement.addEventListener("webglcontextlost",()=>{
    delete box.dataset.ready
  },{signal})
  renderer.domElement.addEventListener("webglcontextrestored",()=>{
    resize()
    box.dataset.ready = ""
  },{signal})
  resize()
  box.dataset.ready = ""
  const queue:Visit[] = []
  const arm = model.getObjectByName(T.PropertyBinding.sanitizeNodeName("UpperArm.L"))
  const rest = new T.Quaternion()
  function perform(visit?:Visit) {
    // Switching theme remounts the lamp.
    const target = visit?.target.isConnected ? visit.target :
      visit?.target.matches(".office-lamp") ? room.querySelector<HTMLElement>(".office-lamp") : null
    if (visit && target && target!==visit.target) {
      if (target instanceof HTMLButtonElement) target.click()
      return
    }
    if (visit && (!target || reduced.matches || renderer.getContext().isContextLost())) {
      visit.apply()
      if (queue.length) perform(queue.shift())
      return
    }
    const bounds = box.getBoundingClientRect()
    const item = target?.getBoundingClientRect()
    const upstairs = !!target?.closest("header")
    const height = bounds.height
    const startX = bounds.left+bounds.width/2
    const startY = bounds.top+height*.97
    const endX = item ? Math.max(height*.17,
      item.left+item.width/2-height*(upstairs ? .21 : .23)) : startX
    const endY = item && upstairs ? item.bottom + height*.97 : startY
    const travel = item ? Math.min(3.2,Math.hypot(endX-startX,endY-startY)/height*1.35) : 0
    const gesture = item ? actions.Reach : actions.Look
    const duration = gesture.getClip().duration
    let time = 0, last = performance.now(), applied = false
    let current:T.AnimationAction|undefined
    if (item) {
      box.style.height = height+"px"
      box.style.left = startX+"px"
      box.style.top = bounds.top+"px"
      box.dataset.moving = ""
    }
    function tick(now:number) {
      const dt = Math.max(0,(now-last)/1000)
      time += dt
      last = now
      if (visit && !applied && (time >= travel+duration*.48 || reduced.matches)) {
        applied = true
        if (upstairs && target && !reduced.matches) {
          target.animate([
            {filter:"drop-shadow(0 0 0 transparent)"},
            {filter:"drop-shadow(0 0 8px #f7a7d6)"},
            {filter:"drop-shadow(0 0 0 transparent)"}
          ],{duration:500})
        }
        visit.apply()
      }
      if (time >= travel*2+duration || reduced.matches) {
        mixer.stopAllAction()
        model.rotation.y = idleAngle
        box.removeAttribute("style")
        delete box.dataset.moving
        delete box.dataset.climbing
        draw()
        frame = 0
        if (queue.length) perform(queue.shift())
        return
      }
      const going = time<travel
      const returning = time>=travel+duration
      const action = going || returning ? actions.Walk : gesture
      if (current !== action) {
        current?.fadeOut(.15)
        action.reset().fadeIn(.15).play()
        current = action
      }
      if (travel) {
        const progress = Math.min(time,travel,2*travel+duration-time)/travel
        const rise = upstairs ? Math.max(0,(progress-.23)/.77) : 0
        const steps = Math.max(4,Math.round(travel*2.7))
        const step = rise*steps
        const climb = (Math.floor(step)+T.MathUtils.smoothstep(step%1,.12,.87))/steps
        box.toggleAttribute("data-climbing",rise>0)
        box.style.left = T.MathUtils.lerp(startX,endX,progress)+"px"
        box.style.top = T.MathUtils.lerp(startY,endY,climb)-height*.97+"px"
        box.style.transform = "translateX(-50%)"
        const angle = (endX < startX ? -1 : 1) * (going ? 1.52 : returning ? -1.52 : 1.1)
        model.rotation.y = T.MathUtils.damp(model.rotation.y,time>2*travel+duration-.2 ? idleAngle : angle,18,dt)
      }
      mixer.update(dt)
      if (arm && item && action===gesture) {
        rest.copy(arm.quaternion)
        const axis = new T.Vector3(1,0,0).applyQuaternion(model.quaternion)
        axis.applyQuaternion(arm.parent!.getWorldQuaternion(new T.Quaternion()).invert())
        const tilt = upstairs ? 1.38 : target?.matches(".office-laptop") ? .72 : .49
        arm.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,-tilt*Math.sin(Math.PI*(time-travel)/duration)**2))
        draw()
        arm.quaternion.copy(rest)
      } else draw()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  box.addEventListener("click",()=>{ if (!frame && !reduced.matches) perform() },{signal})
  return (visit:Visit)=>{ if (frame) queue.push(visit); else perform(visit) }
}
