// Shared by the loading image and the live rig. The chair sprite's padded
// bounds include the wheels, so anchor the hips to the cushion.
export function seatPosition(box:HTMLElement,room:HTMLElement,chair:HTMLElement,yaw:number) {
  const r=room.getBoundingClientRect(), c=chair.getBoundingClientRect()
  const h=box.getBoundingClientRect().height
  return {x:c.left-r.left+c.width*.5+Math.sin(yaw)*h*.142,y:c.top-r.top+c.height*.456+h*.155}
}
