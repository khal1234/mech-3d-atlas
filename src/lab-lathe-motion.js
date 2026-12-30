    // Same phase on each pass, then radial withdrawal, then and only then Z return.
    // Spindle rotates monotonically forward (ω > 0) across all pass phases with integer rev/pass sync.
    const passes=ctx.params.passes,cutRevs=(start-stop)/pitch,leadRevs=1,retRevs=3,passRevs=leadRevs+cutRevs+retRevs;
    function update(state){
      const n=clamp(state.p)*passes,k=Math.min(passes-1,Math.floor(n)),u=n-k;
      const f=clamp((u-.04)/.74),xf=mix(start,stop,f);
      const x=mix(xf,start,ease(u,.84,.985));
      const z=mix(R+.22,R-depth*(k+1)/passes,ease(u,0,.04)*(1-ease(u,.78,.84)));
      const revInPass=u<.04?leadRevs*(u/.04):u<=.78?leadRevs+cutRevs*f:leadRevs+cutRevs+retRevs*((u-.78)/.22);
      rotating.rotation.x=TAU*(k*passRevs+revInPass);
      saddle.position.x=x;
      slide.position.z=z;
      machine(xf,k);
    }
    CAD.tag(frame,'bed');
    for(const ob of frame.children)if(ob.position.x>1.95)CAD.tag(ob,'tailstock');
    CAD.tag(findCentre(),'tailstock');
    const cCollar=rotating.getObjectByName('centre-collar');
    if(cCollar)CAD.tag(cCollar,'tailstock');
    function findCentre(){return rotating.getObjectByName('centre')}
    CAD.tag(chuck,'chuck');CAD.tag(stock,'work');
    CAD.tag(saddle,'bed');CAD.tag(slide,'tool');
    function anchors(){
      return {chuck:[-2.5,.71,.80],tailstock:[2.95,.4,.46],work:[-.12,.48,.4],
        tool:[saddle.position.x,0,slide.position.z],bed:[.17,-1.67,1.3]};
    }
    update({p:0});
    return {root,update,anchors};
  };
})();
