import { deskPath, type Point } from "./deskPath"
import { seatPosition } from "./seatPosition"
import {repairSleeves} from "./repairSleeves"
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
  repairSleeves(model)
  scene.add(model,new T.HemisphereLight(0xfffaf5,0xf5edeb,1.9))
  for (const [x,y,z,k] of [[2,4,4,1.75],[-2,2,-2,1.85]]) {
    const light = new T.DirectionalLight(0xfff9f4,k)
    light.position.set(x,y,z)
    scene.add(light)
  }
  const mixer = new T.AnimationMixer(model)
  const actions = Object.fromEntries(animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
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
  const desk=room.querySelector<HTMLElement>(".office-desk")!
  const chair=room.querySelector<HTMLElement>(".office-chair")!
  const queue:Visit[]=[]
  const {clamp,lerp,smoothstep}=T.MathUtils
  const ease=(t:number)=>smoothstep(t,0,1)
  const bone=(name:string)=>model.getObjectByName(name)!
  const xAxis=new T.Vector3(1,0,0)
  const head=bone("Head")
  const spine=bone("Spine")
  const chest=bone("Chest")
  const hips=bone("Hips")
  // Three skips writes for unchanged tracks. Restore the unmodified pose
  // before requesting another sample, including stationary gestures.
  const poseBones:T.Object3D[]=[]
  model.traverse(o=>{ if (o instanceof T.Bone) poseBones.push(o) })
  const original=poseBones.map(o=>o.quaternion.clone())
  const originalHips=hips.position.clone()
  let active:T.AnimationAction|undefined
  // Sample by distance or gesture progress. Never integrate a correction into
  // the next pose, even for the held last frame of Sit.
  function sample(name:string,progress:number,weight=1) {
    poseBones.forEach((o,i)=>o.quaternion.copy(original[i]))
    hips.position.copy(originalHips)
    const action=actions[name]
    if (action!==active) {
      active?.stop()
      active=action
      action.reset().play()
    }
    action.setEffectiveWeight(weight)
    action.time=clamp(progress,0,.999999)*action.getClip().duration
    mixer.update(0)
    poseBones.forEach((o,i)=>original[i].copy(o.quaternion))
    originalHips.copy(hips.position)
  }
  function pitch(joint:T.Object3D,angle:number) {
    const axis=xAxis.clone().applyQuaternion(model.quaternion)
    axis.applyQuaternion(joint.parent!.getWorldQuaternion(new T.Quaternion()).invert())
    joint.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,angle))
  }
  function stride(phase:number,weight:number,stairs=false) {
    sample("Walk",phase%1,weight)
    const swing=Math.cos(phase*Math.PI*2)*weight
    for (const [side,sign] of [["L",1],["R",-1]] as const) {
      const knee=stairs ? Math.max(0,-sign*Math.sin(phase*Math.PI*2))*weight : 0
      pitch(bone("Thigh"+side),-.074*sign*swing-.43*knee)
      pitch(bone("Shin"+side),.51*knee)
      pitch(bone("UpperArm"+side),.095*sign*swing)
      pitch(bone("Forearm"+side),-.12*weight+.06*sign*swing)
    }
    chest.rotateY(.067*swing)
    head.rotateY(-.05*swing)
    hips.position.y+=.003*weight*Math.sin(phase*2*Math.PI)**2
  }

  let seated=true
  let busy=false
  const height=()=>box.getBoundingClientRect().height
  function center(el:Element,fx=.5,fy=.5):Point {
    const rect=el.getBoundingClientRect(), r=room.getBoundingClientRect()
    return {x:rect.left+fx*rect.width-r.left,y:rect.top+fy*rect.height-r.top}
  }
  function bounds() {
    const rect=desk.getBoundingClientRect(), r=room.getBoundingClientRect()
    return {left:rect.left-r.left,right:rect.right-r.left,
      back:rect.top-r.top+.73*rect.height,front:rect.bottom-r.top+.047*height()}
  }
  let point=seatPosition(box,room,chair,.10)
  function place(p:Point) {
    point=p
    const fixed=box.hasAttribute("data-climbing")
    const r=room.getBoundingClientRect()
    const top=p.y-height()*.967
    box.style.left=(p.x+(fixed?r.left:0))+"px"
    box.style.top=(top+(fixed?r.top:0))+"px"
  }
  const blocked=()=>reduced.matches || renderer.getContext().isContextLost()
  function animate(seconds:number,pose:(u:number)=>void):Promise<void> {
    return new Promise(resolve=>{
      let start:number|undefined
      function tick(now:number) {
        if (signal.aborted) return
        start??=now
        const u=blocked()||!seconds?1:Math.min(1,(now-start)/(1000*seconds))
        pose(u)
        draw()
        if (u===1) { frame=0; resolve() }
        else frame=requestAnimationFrame(tick)
      }
      frame=requestAnimationFrame(tick)
    })
  }
  async function walk(to:Point,endAngle:number,behind=false) {
    const start=point, angle=model.rotation.y, h=height()
    const route=deskPath(start,to,box.hasAttribute("data-behind"),behind,bounds(),h,room.clientWidth)
    const d=route.total/h
    let facing=angle
    const nearest=(a:number,b:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))
    const steps=Math.max(1,Math.round(d/.185))
    const turn=Math.min(1,d/.15)
    const duration=d<.03 ? .22 : Math.max(.38,d/.63+.18)
    await animate(duration,u=>{
      // Ease into the first planted foot and slow down only on the last.
      const edge=Math.min(.25,.13/duration)
      const t=u<edge ? u*u/(2*edge) : u>1-edge ? 1-edge-(1-u)**2/(2*edge) : u-edge/2
      const k=t/(1-edge)
      const weight=ease(u/edge)*ease((1-u)/edge)*Math.min(1,d/.145)
      const distance=route.total*k
      const before=route.at(distance-.065*h), after=route.at(distance+.065*h)
      const tangent=Math.atan2(after.x-before.x,after.y-before.y)
      facing=nearest(facing,tangent)
      const yaw=lerp(angle,facing,turn*ease(u/(edge+.04)))
      model.rotation.y=lerp(yaw,nearest(yaw,endAngle),ease((u-1+edge+.04)/(edge+.04)))
      stride(.25+steps*k/2,weight)
      const p=route.at(distance)
      place(p)
      box.toggleAttribute("data-behind",route.behind(p))
    })
    model.rotation.y=endAngle
  }
  async function climb(to:Point) {
    const start=point
    const steps=Math.max(2,Math.round(Math.abs(to.y-start.y)/height()/.125))
    box.style.height=height()+"px"
    box.dataset.climbing=""
    await animate(steps*.32,u=>{
      const s=u*steps
      const rise=(Math.floor(s)+smoothstep(s%1,.08,.91))/steps
      stride(.25+s/2,ease(s*2)*ease((steps-s)*2),true)
      place({x:lerp(start.x,to.x,u),y:lerp(start.y,to.y,rise)})
    })
  }

  // Solve the upper arm and forearm in the plane of the selected object.
  // Local +Y along each bone points from the joint to its child.
  function reach(aim:Point,side:number,amount:number) {
    const h=height()/1.06
    const high=(point.y-aim.y)/h
    const bend=1-smoothstep(high,.244,.49)
    sample("Sit",.92*bend*amount)
    pitch(spine,amount*(.075+.69*bend))
    pitch(chest,.16*bend*amount)
    pitch(head,amount*clamp((.59-high)*.8-.35*bend,-.3,.24))
    const arm=bone("UpperArm"+(side>0?"R":"L"))
    const forearm=arm.children[0]
    const shoulder=arm.getWorldPosition(new T.Vector3())
    const dx=Math.abs((aim.x-point.x)/h-shoulder.x)
    const dy=high-shoulder.y-.029*bend
    const a=forearm.position.length(), b=.181
    const length=clamp(Math.hypot(dx,dy),.13,a+b-.002)
    const tilt=Math.atan2(dx,-dy)
    const elbow=Math.acos(clamp((length*length-a*a-b*b)/(2*a*b),-1,1))
    const upper=tilt-Math.atan2(b*Math.sin(elbow),a+b*Math.cos(elbow))
    function aimBone(joint:T.Object3D,angle:number) {
      const parent=joint.parent!.getWorldQuaternion(new T.Quaternion())
      const world=parent.clone().multiply(joint.quaternion)
      const from=new T.Vector3(0,1,0).applyQuaternion(world)
      const to=new T.Vector3(side*Math.sin(angle),-Math.cos(angle),.05).normalize()
      const delta=new T.Quaternion().setFromUnitVectors(from,to)
      const local=parent.invert().multiply(delta).multiply(world)
      joint.quaternion.slerp(local,amount)
    }
    aimBone(arm,upper)
    aimBone(forearm,upper+elbow)
    pitch(bone("UpperArm"+(side>0?"L":"R")),amount*(.14+.26*bend))
  }
  function contact(target:Element) {
    if (target.matches(".strip-controls button")) return center(target,.5,.75)
    if (target.matches(".office-trash-object")) return center(target,.5,.15)
    if (target.matches(".office-chair")) return center(target,.5,.39)
    if (target.matches(".office-lamp")) return center(target,.65,.82)
    if (target.matches(".office-laptop")) return center(target,.19,target.getAttribute("aria-pressed")==="true" ? .15 : .85)
    if (target.matches(".studio-phone")) return center(target,.46,.29)
    if (target.matches(".wall-notes")) {
      const p=center(target,0,0), size=target.clientWidth/(matchMedia("(max-width:640px)").matches?6:3)
      return {x:p.x+size/2,y:p.y+size/2}
    }
    if (target.matches(".note-pad")) return center(target,.5,.86)
    if (target.matches(".office-drawer button")) {
      const fraction=parseFloat(getComputedStyle(target).getPropertyValue("--y"))/100
      return center(target,.5,fraction+.083)
    }
    return center(target)
  }
  async function interact(task:Visit) {
    const target=task.target
    if (!target.isConnected && target.matches(".office-lamp")) {
      room.querySelector<HTMLButtonElement>(".office-lamp")?.click()
      return
    }
    if (!target.isConnected || blocked()) { task.apply(); return }
    const aim=contact(target), h=height()
    const area=bounds()
    const up=!!target.closest("header,.wall-notes")
    const behind=up ? box.hasAttribute("data-behind") :
      target.matches(".office-lamp,.office-laptop,.studio-phone,.note-pad,.office-chair")
    const floor=behind ? area.back : area.front
    const level=(floor-aim.y)/h
    const side=aim.x<point.x ? -1:1
    const dir=aim.x<.42*h ? -1 : aim.x>room.clientWidth-.42*h ? 1 : side
    const low=1-smoothstep(level,.28,.49)
    const dist=h*(up ? .127 : lerp(.248,.154,low)-.074*smoothstep(level,.67,.81))
    const end={x:aim.x-dir*dist,y:behind ? floor : Math.min(room.clientHeight-.044*h,Math.max(floor,aim.y+.223*h))}
    const base=up ? {x:end.x-dir*.19*h,y:floor} : end
    await walk(base,dir*1.48,behind)
    if (up) await climb({x:end.x,y:aim.y+h*.819})
    const duration=low>.4? .62:.41
    await animate(duration,u=>reach(aim,dir,ease(u)))
    task.apply()
    await animate(duration+.09,u=>reach(aim,dir,1-smoothstep(u,.17,1)))
    if (up) {
      await climb(base)
      delete box.dataset.climbing
      box.style.removeProperty("height")
      place(base)
    }
  }

  function seatAngle() {
    const span=chair.querySelector("span")!
    const view=Number(span.dataset.view)
    box.toggleAttribute("data-back",view>=3)
    return (view*Math.PI/4 || .10)*(span.classList.contains("reverse")?-1:1)
  }
  function sitFrame(progress:number) {
    model.rotation.y=seatAngle()
    sample("Sit",progress)
    place(seatPosition(box,room,chair,model.rotation.y))
    box.style.setProperty("--foot-opacity",String(1-ease(progress)))
  }
  function restInChair() {
    seated=true
    box.dataset.behind=""
    box.dataset.seated=""
    sitFrame(1)
  }
  restInChair()
  resize()
  box.dataset.ready=""
  function followChair() {
    if (!seated || busy) return
    sitFrame(1)
    draw()
  }
  const chairObserver=new MutationObserver(followChair)
  chairObserver.observe(chair,{attributes:true,subtree:true})
  const roomObserver=new ResizeObserver(followChair)
  roomObserver.observe(room)
  signal.addEventListener("abort",()=>{chairObserver.disconnect();roomObserver.disconnect()})

  async function run() {
    busy=true
    box.dataset.moving=""
    do {
      if (seated) {
        delete box.dataset.seated
        await animate(.79,u=>sitFrame(1-u))
        seated=false
        delete box.dataset.back
      }
      while (queue.length) await interact(queue.shift()!)
      if (blocked()) break
      const yaw=seatAngle()
      const p=seatPosition(box,room,chair,yaw)
      await walk(p,yaw,true)
      await animate(.97,sitFrame)
      seated=true
      box.dataset.seated=""
    } while (queue.length)
    delete box.dataset.moving
    if (blocked()) {
      restInChair()
      draw()
    }
    busy=false
  }
  box.addEventListener("click",async()=>{
    if (busy || blocked()) return
    busy=true
    await animate(1.65,u=>{
      sitFrame(1)
      head.rotateY(.46*Math.sin(u*2*Math.PI)*Math.sin(Math.PI*u))
    })
    busy=false
    if (queue.length) void run()
  },{signal})
  return (task:Visit)=>{
    queue.push(task)
    if (!busy) void run()
  }
}
