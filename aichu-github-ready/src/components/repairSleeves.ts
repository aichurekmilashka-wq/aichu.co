import { SkinnedMesh, type Object3D } from "three"

// The fitted jacket almost touches both sleeves. The automatic skinning bound
// vertices across that gap. Separate the surfaces below the armpits, welding
// UV seams by position for connectivity only. Leave the actual mesh intact.
export function repairSleeves(model:Object3D) {
  const mesh = model.getObjectByName("Aichu")
  if (!(mesh instanceof SkinnedMesh)) return
  const { position:p, skinIndex:j, skinWeight:w } = mesh.geometry.attributes
  const triangles = mesh.geometry.index?.array
  if (!triangles || p.count !== 1036770) return
  const names = mesh.skeleton.bones.map(b=>b.name)
  const isArm = names.map(name=>/^(UpperArm|Forearm|Hand)[LR]$/.test(name))
  const parent = new Int32Array(p.count).fill(-1)
  const seams = new Map<string,number>()
  const band:number[] = []
  for (let i=0;i<p.count;i++) {
    const y=p.getY(i)
    if (y<.401 || y>.564 || Math.abs(p.getX(i))<.04 || p.getZ(i)<-.03) continue
    const key=p.getX(i)+":"+y+":"+p.getZ(i)
    parent[i]=seams.get(key) ?? i
    seams.set(key,parent[i])
    band.push(i)
  }
  function root(i:number) {
    while (parent[i]!==i) {
      parent[i]=parent[parent[i]]
      i=parent[i]
    }
    return i
  }
  for (let i=0;i<triangles.length;i+=3) {
    const a=triangles[i], b=triangles[i+1], c=triangles[i+2]
    if (parent[a]<0 || parent[b]<0 || parent[c]<0) continue
    const r=root(a)
    parent[root(b)]=r
    parent[root(c)]=r
  }
  const sleeves = new Set<number>()
  for (const i of band) if (Math.abs(p.getX(i))>.115 && p.getY(i)<.52) sleeves.add(root(i))
  for (const i of band) {
    const sleeve=sleeves.has(root(i))
    const y=p.getY(i)
    let sum=0
    for (let k=0;k<4;k++) if (isArm[j.getComponent(i,k)]===sleeve) sum+=w.getComponent(i,k)
    if (sum>.99999) continue
    const amount=Math.min(1,(.564-y)/.021)
    if (sum<.00001) {
      const bone=sleeve ? (y>.512?"UpperArm":"Forearm")+(p.getX(i)>0?"L":"R") :
        y>.542?"Chest":y>.48?"Spine":"Hips"
      const index=names.indexOf(bone)
      if (index<0) continue
      j.setXYZW(i,index,j.getX(i),0,0)
      w.setXYZW(i,amount,1-amount,0,0)
    } else {
      for (let k=0;k<4;k++) {
        const keep=isArm[j.getComponent(i,k)]===sleeve
        w.setComponent(i,k,w.getComponent(i,k)*(1-amount+(keep?amount/sum:0)))
      }
    }
  }
}
