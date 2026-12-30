  // Same orientation as the overview. The selected feature remains in view as the lens closes in.
  const studyMoments=__OBSERVATION_TABLE__;
  function linkedMoment(s){
    const row=studyMoments[activeSpec.id];if(!row)return null;
    const [t,factor,x,y,title,...notes]=row;
    const at=s.variantId==='threading'?1-(1-.68)/Math.max(1,s.params.passes):t;
    const c=activeSpec.camera||{},eye=c.pos||[5.2,3.8,6.2],aim=c.target||[0,0,0];
    const [X,Y,Z]=eye.map((u,j)=>u-aim[j]);
    const yaw=Math.atan2(X,Z),pitch=Math.atan2(Y,Math.hypot(X,Z));
    const text=notes[s.variantIndex]||notes[0];
    const start=Math.max(0,Math.min(at-.05,Math.max(.05,at-.27))),end=Math.min(1.05,Math.max(at+.05,Math.min(1,at+.28)));
    return [start,at,end,factor,yaw,pitch,x,y,aim[2],title,text];
  }
