// An offline contact sheet linked to existing images; no second render.
export function actingReview(plan,report,movie,hybrid){
 const picks=new Map()
 const mark=(frame,label)=>{
  if(frame<0||frame>=plan.frames)return
  if(!picks.has(frame))picks.set(frame,new Set())
  picks.get(frame).add(label)
 }
 for(const s of plan.shots){
  mark(s.start,'Cut in')
  mark(Math.floor((s.start+s.end-1)/2),'Performance')
  mark(s.end-1,'Cut out')
 }
 for(const track of Object.values(plan.speech??{})){
  for(const shot of plan.shots){
   const cues=track.filter(c=>c.start<shot.end&&c.end>shot.start)
   for(const sound of ['a','m','o']){
    const c=cues.find(c=>c.sound===sound)
    if(c)mark(Math.floor((Math.max(shot.start,c.start)+Math.min(c.end,shot.end)-1)/2),'Mouth /'+sound+'/')
   }
  }
 }
 for(const p of plan.props??[])mark(Math.floor((p.start+p.end-1)/2),'Contact')
 for(const [f] of report.flags)mark(f,'Inspect')
 const cards=[...picks].sort(([a],[b])=>a-b).map(([frame,labels])=>{
  const url='studio-'+movie+'/f'+String(frame).padStart(4,'0')+'.jpg'+(hybrid?'.png':'')
  return '<a href="'+url+'"><img loading="lazy" src="'+url+'" alt="Frame '+frame+'"><b>'+frame+'</b> '+[...labels].join(' · ')+'</a>'
 })
 return '<!doctype html><meta charset="utf-8"><title>Acting review</title><style>body{background:#19212a;color:#fff;font:16px system-ui;margin:4%}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px}img{display:block;width:100%;margin-bottom:8px}a{color:#fff;text-decoration:none;font-size:14px}b{color:#ffcb84}</style><h1>Acting review</h1><p>Inspect lip contact, expression changes, eyelines, hands and pose continuity. Open any frame at full size.</p><main>'+cards.join('')+'</main>'
}
