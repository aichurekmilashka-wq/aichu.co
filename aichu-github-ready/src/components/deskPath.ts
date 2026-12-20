export type Point={x:number,y:number}
export type DeskBounds={left:number,right:number,back:number,front:number}
const length=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y)
const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})

// The desk is a rectangle on the floor plane. A route between depth
// layers must round both corners on one side, even on the way home.
export function deskPath(start:Point,end:Point,fromBack:boolean,toBack:boolean,
  desk:DeskBounds,height:number,width:number) {
  const waypoints=[start]
  if (fromBack!==toBack) {
    const gap=Math.min(height*.16,desk.left-height*.15,width-desk.right-height*.15)
    const rails=[desk.left-gap,desk.right+gap]
    const cost=(x:number)=>Math.abs(x-start.x)+Math.abs(x-end.x)
    const x=cost(rails[0])<=cost(rails[1]) ? rails[0]:rails[1]
    waypoints.push({x,y:start.y},{x,y:end.y})
  }
  waypoints.push(end)
  const points=[start]
  const distances=[0]
  let total=0
  function add(p:Point) {
    const d=length(points[points.length-1],p)
    if (d<.001) return
    total+=d
    points.push(p)
    distances.push(total)
  }
  for (let i=1;i<waypoints.length-1;i++) {
    const prev=waypoints[i-1], corner=waypoints[i], next=waypoints[i+1]
    const a=length(prev,corner), b=length(next,corner)
    const radius=Math.min(.09*height,.43*a,.43*b)
    if (!radius) { add(corner); continue }
    const enter=mix(corner,prev,radius/a), exit=mix(corner,next,radius/b)
    add(enter)
    for (let j=1;j<=12;j++) {
      const t=j/12
      add(mix(mix(enter,corner,t),mix(corner,exit,t),t))
    }
  }
  add(end)
  function at(distance:number):Point {
    if (distance<=0) return start
    if (distance>=total) return end
    const i=distances.findIndex(d=>d>=distance)
    return mix(points[i-1],points[i],(distance-distances[i-1])/(distances[i]-distances[i-1]))
  }
  return {total,at,behind:(p:Point)=>fromBack===toBack ? toBack : p.y<(desk.front+desk.back)/2}
}
