import { test } from "node:test"
import assert from "node:assert/strict"
import { deskPath } from "../src/components/deskPath.ts"

for (const [width,height,left,right,back,front] of [
  [390,169,47,332,345,395],
  [1200,344,312,852,492,570],
]) {
  const desk={left,right,back,front}
  const chair={x:width*.51,y:back-height*.11}
  for (const [side,x] of [["left",width*.34],["right",width*.8]]) {
    test(`${width}px: round the ${side} edge on both legs of a visit`,()=>{
      const target={x,y:front+height*.09}
      const out=deskPath(chair,target,true,false,desk,height,width)
      const home=deskPath(target,chair,false,true,desk,height,width)
      assert.deepEqual(out.at(0),chair)
      assert.deepEqual(out.at(out.total),target)
      assert.ok(Math.abs(out.total-home.total)<.001)
      let crossings=0, behind=true
      for (let i=0;i<=200;i++) {
        const p=out.at(out.total*i/200)
        const q=home.at(home.total*(1-i/200))
        assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<.001)
        if (p.y>back && p.y<front)
          assert.ok(side==="left" ? p.x<left-height*.07 : p.x>right+height*.07)
        if (behind!==out.behind(p)) {
          crossings++
          behind=out.behind(p)
          assert.ok(p.x<left || p.x>right)
        }
      }
      assert.equal(crossings,1)
    })
  }
  test(`${width}px: reach desktop objects from behind and stay on that side`,()=>{
    const target={x:right-height*.22,y:back}
    const path=deskPath(chair,target,true,true,desk,height,width)
    assert.ok(path.behind(path.at(path.total/2)))
    assert.equal(path.total,Math.hypot(target.x-chair.x,target.y-chair.y))
    assert.deepEqual(deskPath(chair,chair,true,true,desk,height,width).at(0),chair)
  })
}
