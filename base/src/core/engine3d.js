/* Single shared WebGLRenderer engine: single view, synced dual viewport comparison, raycast highlighting, SVG callouts, on-demand card thumbnails */
(function () {
  'use strict';
  const T = window.THREE;

  function makeStudioEnv(renderer) {
    if (!T.PMREMGenerator) return null;
    try {
      const envScene = new T.Scene();
      envScene.background = new T.Color(0xe9eff5);
      const panel = (color, intensity, w, h, pos, rot) => {
        const m = new T.Mesh(
          new T.PlaneGeometry(w, h),
          new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(intensity), side: T.DoubleSide })
        );
        m.position.set(pos[0], pos[1], pos[2]);
        if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
        envScene.add(m);
      };
      // Studio softboxes: bright cool overhead, warm key side, neutral bounce floor, crisp rim strip
      panel(0xffffff, 2.2, 18, 18, [0, 10, 0], [Math.PI / 2, 0, 0]);
      panel(0xfff4e0, 2.4, 12, 9, [9, 5, 7], [0, -Math.PI / 3, 0]);
      panel(0xdbeafe, 1.5, 14, 10, [-10, 4, -5], [0, Math.PI / 2.6, 0]);
      panel(0xf1f5f9, 1.1, 10, 4, [0, 3, -10], [0, 0, 0]);
      panel(0x64748b, 0.55, 22, 22, [0, -8, 0], [-Math.PI / 2, 0, 0]);
      const pmrem = new T.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(envScene, 0.035);
      pmrem.dispose();
      envScene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      return envRT;
    } catch (e) {
      return null;
    }
  }

  function makeLights(scene, withShadow) {
    scene.add(new T.HemisphereLight(0xf8fafc, 0x94a3b8, 0.85));
    const key = new T.DirectionalLight(0xfff9f0, 1.55);
    key.position.set(6, 10, 8);
    if (withShadow) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 32;
      key.shadow.camera.left = -7;
      key.shadow.camera.right = 7;
      key.shadow.camera.top = 7;
      key.shadow.camera.bottom = -7;
      key.shadow.bias = -0.0008;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);
    const rim = new T.DirectionalLight(0xbae6fd, 0.80);
    rim.position.set(-7, 4.5, -6);
    scene.add(rim);
    const fill = new T.DirectionalLight(0xe2e8f0, 0.45);
    fill.position.set(-3, -3, 6);
    scene.add(fill);
  }

  let _contactShadowTex = null;
  function getContactShadowTexture() {
    if (_contactShadowTex) return _contactShadowTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.24)');
      grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.11)');
      grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    _contactShadowTex = new T.CanvasTexture(c);
    return _contactShadowTex;
  }

  function makeStudioFloor() {
    const grp = new T.Group();
    grp.userData.isHelper = true;
    const shadowPlane = new T.Mesh(
      new T.PlaneGeometry(18, 18),
      new T.ShadowMaterial({ opacity: 0.22 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -2.20;
    shadowPlane.receiveShadow = true;
    shadowPlane.userData.isHelper = true;
    grp.add(shadowPlane);

    const disc = new T.Mesh(
      new T.PlaneGeometry(9.2, 7.6),
      new T.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -2.195;
    disc.userData.isHelper = true;
    grp.add(disc);

    const g = new T.GridHelper(12, 12, 0x94a3b8, 0x94a3b8);
    g.position.y = -2.192;
    const mats = Array.isArray(g.material) ? g.material : [g.material];
    mats.forEach(m => { m.transparent = true; m.opacity = 0.14; });
    g.userData.isHelper = true;
    grp.add(g);
    return grp;
  }

  function applyShadowFlags(root) {
    if (!root) return;
    root.traverse(obj => {
      if (!obj.isMesh || obj.userData.isHelper || obj.userData.isArrow || obj.userData.isEdge) return;
      const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!m || m.transparent) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
    });
  }

  class Engine3D {
    constructor(canvas, hudSvg, onPickPart) {
      this.canvas = canvas;
      this.hudSvg = hudSvg;
      this.onPickPart = onPickPart || (() => {});
      this.renderer = new T.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.localClippingEnabled = true;
      this.renderer.setScissorTest(true);
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.06;
      if (this.renderer.shadowMap) {
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = T.PCFSoftShadowMap;
      }

      this.envRT = makeStudioEnv(this.renderer);
      this.sceneA = new T.Scene();
      this.sceneB = new T.Scene();
      if (this.envRT) {
        this.sceneA.environment = this.envRT.texture;
        this.sceneB.environment = this.envRT.texture;
      }
      makeLights(this.sceneA, true);
      makeLights(this.sceneB, true);
      this.gridA = makeStudioFloor();
      this.gridB = makeStudioFloor();
      this.sceneA.add(this.gridA);
      this.sceneB.add(this.gridB);

      this.persp = new T.PerspectiveCamera(36, 1.6, 0.1, 120);
      this.ortho = new T.OrthographicCamera(-4, 4, 3, -3, 0.1, 120);
      this.useOrtho = false;

      this.yaw = 0.55;
      this.pitch = 0.36;
      this.dist = 8.4;
      this.baseSpan = 6.2;
      this.target = new T.Vector3(0, 0, 0);

      this.dual = false;
      this.mountedA = null;
      this.mountedB = null;
      this.activeSpec = null;
      this.selectedPart = null;
      this.showLabels = true;
      this.clipPlane = new T.Plane(new T.Vector3(0, 0, -1), 0);
      this.raycaster = new T.Raycaster();
      this.thumbCache = new Map();
      this.thumbQueue = [];
      this.thumbBusy = false;

      this.width = 640;
      this.height = 400;
      this._lastSizeKey = '';
      this.clearHudCaches();
      this.resize();
      this._bindControls();
    }

    get camera() { return this.useOrtho ? this.ortho : this.persp; }

    clearHudCaches(sideKey) {
      if (!sideKey) {
        this._badgeOffsets = new Map();
        this._badgeAnchorCache = new Map();
        this._badgeScreenCache = new Map();
        this._visAnchorCache = new Map();
        this._datumCache = new Map();
        this._pinSlotCache = new Map();
        this.lastHUD = '';
        return;
      }
      const prefix = sideKey + ':';
      for (const m of [
        this._badgeOffsets,
        this._badgeAnchorCache,
        this._badgeScreenCache,
        this._visAnchorCache,
        this._datumCache,
        this._pinSlotCache
      ]) {
        if (!m) continue;
        for (const k of Array.from(m.keys())) {
          if (String(k).startsWith(prefix)) m.delete(k);
        }
      }
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return false;
      const lab = typeof document !== 'undefined' ? document.getElementById('atlas-lab') : null;
      if (lab && lab.hidden) return false;
      const rect = parent.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 80) return false;
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w !== this.width || h !== this.height) {
        this.width = w;
        this.height = h;
        this.renderer.setSize(w, h, false);
        this.clearHudCaches();
      }
      return true;
    }

    setCameraAngles(yaw,pitch,dist){if(Number.isFinite(yaw))this.yaw=yaw;if(Number.isFinite(pitch))this.pitch=Math.max(-1.42,Math.min(1.42,pitch));if(Number.isFinite(dist))this.dist=Math.max(2.4,Math.min(26,dist))}
    setCameraFromSpec(spec) {
      const cam = (spec && spec.camera) || {};
      const pos = cam.pos || [5.2, 3.8, 6.2];
      const tgt = cam.target || [0, 0, 0];
      this.target.set(tgt[0], tgt[1], tgt[2]);
      const v = new T.Vector3(pos[0] - tgt[0], pos[1] - tgt[1], pos[2] - tgt[2]);
      this.dist = Math.max(2.6, v.length());
      this.yaw = Math.atan2(v.x, v.z);
      this.pitch = Math.asin(Math.max(-0.98, Math.min(0.98, v.y / this.dist)));
      this.baseSpan = cam.span || Math.max(3.6, this.dist * 0.72);
      this.persp.fov = cam.fov || 36;
      this.persp.updateProjectionMatrix();
    }

    _syncCamera(aspect) {
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      // Automatically pull back on narrow panes (dual split or mobile portrait) so horizontal width never clips
      const narrowBoost = Math.max(1.06,1.53/aspect)*(this.activeSpec?.camera?.pad||1);
      const effDist = this.dist * narrowBoost;
      const px = this.target.x + effDist * cp * sy;
      const py = this.target.y + effDist * sp;
      const pz = this.target.z + effDist * cp * cy;
      this.persp.aspect = aspect;
      this.persp.position.set(px, py, pz);
      this.persp.lookAt(this.target);
      this.persp.clearViewOffset();
      this.persp.updateProjectionMatrix();

      const h = 2 * effDist * Math.tan((this.persp.fov * Math.PI / 180) / 2);
      const w = h * aspect;
      this.ortho.left = -w / 2; this.ortho.right = w / 2;
      this.ortho.top = h / 2; this.ortho.bottom = -h / 2;
      this.ortho.position.set(px, py, pz);
      this.ortho.lookAt(this.target);
      this.ortho.updateProjectionMatrix();
    }

    clearScene() {
      if (this.mountedA) {
        this.sceneA.remove(this.mountedA.root);
        try { if (this.mountedA.dispose) this.mountedA.dispose(); } catch (e) {}
        window.CAD.dispose(this.mountedA.root);
        this.mountedA = null;
      }
      if (this.mountedB) {
        this.sceneB.remove(this.mountedB.root);
        try { if (this.mountedB.dispose) this.mountedB.dispose(); } catch (e) {}
        window.CAD.dispose(this.mountedB.root);
        this.mountedB = null;
      }
    }

    mount(spec, ctxA, ctxB, dual) {
      this.clearScene();
      this.activeSpec = spec;
      this.dual = !!dual;
      this.selectedPart = null;
      this.clearHudCaches();
      const mA = spec.mount(ctxA);
      applyShadowFlags(mA.root);
      this.mountedA = mA;
      this.sceneA.add(mA.root);
      this.gridA.visible = spec.showGrid !== false;
      this.gridB.visible = spec.showGrid !== false;

      if (this.dual && ctxB) {
        const mB = spec.mount(ctxB);
        applyShadowFlags(mB.root);
        this.mountedB = mB;
        this.sceneB.add(mB.root);
      }
    }

    _applyHighlight(root, partId) {
      if (!root) return;
      root.traverse(obj => {
        if (!obj.isMesh || !obj.material || obj.userData.isHelper) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        let node=obj;
        while(node.parent&&!node.userData.partId)node=node.parent;
        const hit = partId && node.userData.partId === partId;
        const dim = partId && !hit;
        if (!obj.userData.baseOpacitySaved) {
          obj.userData.baseOp = mats.map(m => m.opacity);
          obj.userData.baseTr = mats.map(m => m.transparent);
          obj.userData.baseOpacitySaved = true;
        }
        // Only modify opacity via temporary cloned material when actively highlighting
        if (partId) {
          if (!obj.userData.hlMat) {
            obj.userData.origMat = obj.material;
            obj.userData.hlMat = Array.isArray(obj.material)
              ? obj.material.map(m => m.clone())
              : obj.material.clone();
            if (Array.isArray(obj.userData.hlMat)) obj.userData.hlMat.forEach(m => { m.userData.shared = false; });
            else obj.userData.hlMat.userData.shared = false;
            obj.material = obj.userData.hlMat;
          }
          const hlist = Array.isArray(obj.material) ? obj.material : [obj.material];
          hlist.forEach((m, idx) => {
            if (hit) {
              m.emissive && m.emissive.setHex(0x134e4a);
              m.emissiveIntensity = 0.45;
              m.opacity = obj.userData.baseOp[idx];
              m.transparent = obj.userData.baseTr[idx];
            } else if (dim) {
              m.transparent = true;
              m.opacity = Math.min(0.28, obj.userData.baseOp[idx]);
              m.emissiveIntensity = 0;
            }
          });
        } else if (obj.userData.hlMat) {
          obj.material = obj.userData.origMat;
          const old = Array.isArray(obj.userData.hlMat) ? obj.userData.hlMat : [obj.userData.hlMat];
          old.forEach(m => m.dispose());
          obj.userData.hlMat = null;
        }
      });
    }

    setSelectedPart(partId) {
      this.selectedPart = partId || null;
      if(!partId){
        for(const m of [this.mountedA,this.mountedB]){
          if(m?.highlight)this._applyHighlight(m.root,null);
          if(m)m.highlight=null;
        }
      }
    }

    _paneParts(mount,state,side) {
      mount.root.updateMatrixWorld(true);
      const ids=new Set();
      const partMeshes=new Map();
      const opaqueList=[];
      const wsTmp=new T.Vector3(),lszTmp=new T.Vector3();
      mount.root.traverseVisible(obj=>{
        if(!obj.isMesh&&!obj.isLine&&!obj.isPoints)return;
        const mat=Array.isArray(obj.material)?obj.material[0]:obj.material;
        if(!mat||mat.visible===false||(mat.transparent&&mat.opacity!==undefined&&mat.opacity<0.06))return;
        const geo=obj.geometry;
        if(!geo||!geo.attributes||!geo.attributes.position)return;
        const dc=geo.drawRange?geo.drawRange.count:Infinity;
        const tot=geo.index?Math.min(geo.index.count,dc):Math.min(geo.attributes.position.count,dc);
        if(tot<(obj.isMesh?3:2))return;
        obj.getWorldScale(wsTmp);
        if(Math.abs(wsTmp.x)<1e-4||Math.abs(wsTmp.y)<1e-4||Math.abs(wsTmp.z)<1e-4)return;
        if(!geo.boundingBox)geo.computeBoundingBox();
        geo.boundingBox.getSize(lszTmp);
        const maxDim=Math.max(lszTmp.x*Math.abs(wsTmp.x),lszTmp.y*Math.abs(wsTmp.y),lszTmp.z*Math.abs(wsTmp.z));
        if(maxDim<0.015)return;
        if(obj.isMesh){
          let ancHelper=false;
          for(let c=obj;c;c=c.parent){
            if(c.userData&&(c.userData.isHelper||c.userData.isArrow||c.userData.isEdge)){ancHelper=true;break;}
          }
          const isThinWire=geo.type==='TubeGeometry'&&(geo.parameters?.radius||1)<0.09;
          if(!ancHelper&&!isThinWire&&(!mat.transparent||mat.opacity===undefined||mat.opacity>=0.80))opaqueList.push(obj);
        }
        let node=obj;
        while(node.parent&&!node.userData.partId)node=node.parent;
        const pid=node.userData.partId;
        if(pid){
          ids.add(pid);
          if(!partMeshes.has(pid))partMeshes.set(pid,[]);
          partMeshes.get(pid).push(obj);
        }
      });
      const anchors=mount.anchors?.(state)||{};
      const defs=this.activeSpec.variants[state.variantIndex].parts||this.activeSpec.parts||[];
      const parts=[];
      defs.forEach((item,i)=>{
        if(!ids.has(item.id))return;
        let entry=this.partMap.get(item.id);
        if(!entry){
          entry={...item,number:i+1,side};
          this.partMap.set(item.id,entry);
        }else{
          entry.side='AB';
          if(entry.name!==item.name){
            entry.name='A · '+entry.name+' / B · '+item.name;
            entry.role='A · '+entry.role+' / B · '+item.role;
          }
        }
        if(anchors[item.id])parts.push(entry);
      });
      // Do not fade a whole panel when a part belongs only to the other side.
      const highlight=ids.has(this.selectedPart)?this.selectedPart:null;
      if((mount.highlight||null)!==highlight){
        this._applyHighlight(mount.root,highlight);
        mount.highlight=highlight;
      }
      return {parts,anchors,partMeshes,opaqueList};
    }

    _resolvePartAnchor(pid,rawPos,ownList,opaqueList,isSel,cacheKey='') {
      if(!rawPos||!ownList||!ownList.length)return null;
      const solidOwn=ownList.filter(m=>{
        for(let c=m;c;c=c.parent){
          if(c.userData&&(c.userData.isArrow||c.userData.isHelper||c.userData.isEdge))return false;
        }
        return true;
      });
      const useList=solidOwn.length?solidOwn:ownList;
      const anc=new T.Vector3(rawPos[0],rawPos[1],rawPos[2]);
      const pL=new T.Vector3(),pW=new T.Vector3(),bestSnap=new T.Vector3();
      let bestDist=Infinity;
      const candPts=[];
      for(const m of useList){
        const geo=m.geometry;
        const gp=geo.parameters||{};
        const pos=geo.attributes.position;
        const index=geo.index;
        const ds=geo.drawRange?geo.drawRange.start:0;
        const dc=geo.drawRange?geo.drawRange.count:Infinity;
        const tot=index?Math.min(index.count,dc):Math.min(pos.count,dc);
        const full=dc>=(index?index.count:pos.count);
        const lb=geo.boundingBox;
        if(m.isMesh&&full&&(geo.type==='BoxGeometry'||m.userData?.isBox)&&lb){
          pL.copy(anc).applyMatrix4(m.matrixWorld.clone().invert());
          pW.set(
            Math.max(lb.min.x,Math.min(lb.max.x,pL.x)),
            Math.max(lb.min.y,Math.min(lb.max.y,pL.y)),
            Math.max(lb.min.z,Math.min(lb.max.z,pL.z))
          ).applyMatrix4(m.matrixWorld);
          const d=anc.distanceTo(pW);
          if(d<bestDist){bestDist=d;bestSnap.copy(pW);}
          const cx=(lb.min.x+lb.max.x)*0.5,cy=(lb.min.y+lb.max.y)*0.5,cz=(lb.min.z+lb.max.z)*0.5;
          for(const [lx,ly,lz] of [[lb.min.x,cy,cz],[lb.max.x,cy,cz],[cx,lb.min.y,cz],[cx,lb.max.y,cz],[cx,cy,lb.min.z],[cx,cy,lb.max.z],[lb.min.x,lb.max.y,lb.max.z],[lb.max.x,lb.max.y,lb.max.z]]){
            candPts.push(new T.Vector3(lx,ly,lz).applyMatrix4(m.matrixWorld));
          }
        }else if(m.isMesh&&full&&geo.type==='CylinderGeometry'&&!gp.openEnded&&(gp.thetaLength===undefined||gp.thetaLength>Math.PI*1.95)){
          pL.copy(anc).applyMatrix4(m.matrixWorld.clone().invert());
          const h=gp.height!==undefined?gp.height:(lb.max.y-lb.min.y);
          const cy=Math.max(-h*0.5,Math.min(h*0.5,pL.y));
          const rT=gp.radiusTop!==undefined?gp.radiusTop:(lb.max.x-lb.min.x)*0.5;
          const rB=gp.radiusBottom!==undefined?gp.radiusBottom:(lb.max.x-lb.min.x)*0.5;
          const rAt=rB+(rT-rB)*((cy+h*0.5)/Math.max(1e-6,h));
          const rad=Math.hypot(pL.x,pL.z);
          const sc=rad>rAt&&rad>1e-6?(rAt/rad):1;
          pW.set(pL.x*sc,cy,pL.z*sc).applyMatrix4(m.matrixWorld);
          const d=anc.distanceTo(pW);
          if(d<bestDist){bestDist=d;bestSnap.copy(pW);}
          for(let k=0;k<6;k++){
            const a=k*Math.PI/3;
            candPts.push(new T.Vector3(rAt*Math.cos(a),cy,rAt*Math.sin(a)).applyMatrix4(m.matrixWorld));
          }
        }else if(m.isMesh&&tot>=3){
          // Compute exact closest point on mesh triangles (subsampled uniformly if huge) in world space
          const nTri=Math.floor(tot/3);
          const triStep=Math.max(1,Math.floor(nTri/240));
          const aW=new T.Vector3(),bW=new T.Vector3(),cW=new T.Vector3();
          const ab=new T.Vector3(),ac=new T.Vector3(),ap=new T.Vector3(),bp=new T.Vector3(),cp=new T.Vector3();
          const qW=new T.Vector3();
          const closestTri=(p,a,b,c,out)=>{
            ab.subVectors(b,a);ac.subVectors(c,a);ap.subVectors(p,a);
            const d1=ab.dot(ap),d2=ac.dot(ap);
            if(d1<=0&&d2<=0)return out.copy(a);
            bp.subVectors(p,b);
            const d3=ab.dot(bp),d4=ac.dot(bp);
            if(d3>=0&&d4<=d3)return out.copy(b);
            const vc=d1*d4-d3*d2;
            if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3);return out.copy(a).addScaledVector(ab,v);}
            cp.subVectors(p,c);
            const d5=ab.dot(cp),d6=ac.dot(cp);
            if(d6>=0&&d5<=d6)return out.copy(c);
            const vb=d5*d2-d1*d6;
            if(vb<=0&&d2>=0&&d6<=0){const w=d2/(d2-d6);return out.copy(a).addScaledVector(ac,w);}
            const va=d3*d6-d5*d4;
            if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return out.copy(b).addScaledVector(cp.subVectors(c,b),w);}
            const denom=1/(va+vb+vc),v=vb*denom,w=vc*denom;
            return out.copy(a).addScaledVector(ab,v).addScaledVector(ac,w);
          };
          const centStep=Math.max(1,Math.floor(nTri/28));
          for(let t=0;t<nTri;t+=triStep){
            const bi=ds+t*3;
            const i0=index?index.getX(bi):bi,i1=index?index.getX(bi+1):(bi+1),i2=index?index.getX(bi+2):(bi+2);
            if(i0>=pos.count||i1>=pos.count||i2>=pos.count)continue;
            aW.fromBufferAttribute(pos,i0).applyMatrix4(m.matrixWorld);
            bW.fromBufferAttribute(pos,i1).applyMatrix4(m.matrixWorld);
            cW.fromBufferAttribute(pos,i2).applyMatrix4(m.matrixWorld);
            if(!Number.isFinite(aW.x)||!Number.isFinite(bW.x)||!Number.isFinite(cW.x))continue;
            closestTri(anc,aW,bW,cW,qW);
            const d=anc.distanceTo(qW);
            if(d<bestDist){bestDist=d;bestSnap.copy(qW);}
            if(candPts.length<28&&(t%centStep===0)){
              candPts.push(new T.Vector3().add(aW).add(bW).add(cW).multiplyScalar(1/3));
            }
          }
        }else{
          const step=Math.max(1,Math.floor(tot/48));
          for(let i=0;i<tot;i+=step){
            const vi=index?index.getX(ds+i):(ds+i);
            if(vi>=pos.count)continue;
            pW.fromBufferAttribute(pos,vi).applyMatrix4(m.matrixWorld);
            if(!Number.isFinite(pW.x))continue;
            const d=anc.distanceTo(pW);
            if(d<bestDist){bestDist=d;bestSnap.copy(pW);}
            if(candPts.length<28)candPts.push(pW.clone());
          }
        }
      }
      if(bestDist>0.24&&Number.isFinite(bestDist))anc.copy(bestSnap);
      if(isSel||!opaqueList||!opaqueList.length)return anc;

      const camPos=this.camera.position;
      const safeIntersectOpaque=()=>{
        try{
          return this.raycaster.intersectObjects(opaqueList,false);
        }catch(e){
          if(!(e instanceof TypeError))throw e;
          // Fallback: intersect per object, skipping any mesh with degenerate/null interpolated normals
          const allHits=[];
          for(let i=0;i<opaqueList.length;i++){
            try{
              const h=this.raycaster.intersectObject(opaqueList[i],false);
              if(h&&h.length)allHits.push(...h);
            }catch(err){
              if(!(err instanceof TypeError))throw err;
            }
          }
          allHits.sort((a,b)=>a.distance-b.distance);
          return allHits;
        }
      };
      const isVisPt=pt=>{
        const dir=pt.clone().sub(camPos);
        const dist=dir.length();
        if(dist<0.05)return true;
        this.raycaster.set(camPos,dir.divideScalar(dist));
        const hits=safeIntersectOpaque();
        if(!hits.length||hits[0].distance>=dist-0.28)return true;
        for(let c=hits[0].object;c;c=c.parent){
          if(c.userData&&c.userData.partId)return c.userData.partId===pid;
        }
        return true;
      };
      if(isVisPt(anc)){
        if(cacheKey&&this._visAnchorCache)this._visAnchorCache.set(cacheKey,{pt:anc.clone(),mode:'anc',occluded:0});
        return anc;
      }
      const prevRec=cacheKey&&this._visAnchorCache?this._visAnchorCache.get(cacheKey):null;
      const prevWorld=(prevRec&&prevRec.pt&&prevRec.pt.isVector3)?prevRec.pt:null;
      // When the anchor becomes occluded temporarily, hold its screen projection (avoid sudden jump across the mesh)
      if(prevRec&&prevRec.mode==='anc'&&prevRec.occluded<60&&prevWorld){
        const prA=anc.clone().project(this.camera);
        if(Math.abs(prA.x)<=0.96&&Math.abs(prA.y)<=0.96&&Math.abs(prA.z)<=1){
          this._visAnchorCache.set(cacheKey,{pt:anc.clone(),mode:'anc',occluded:prevRec.occluded+1});
          return anc;
        }
      }
      let bestVis=null,bestScore=Infinity;
      for(let ci=0;ci<candPts.length;ci++){
        const cp=candPts[ci];
        const pr=cp.clone().project(this.camera);
        if(Math.abs(pr.x)>0.96||Math.abs(pr.y)>0.96||Math.abs(pr.z)>1)continue;
        if(isVisPt(cp)){
          const score=cp.distanceTo(anc)+(prevWorld?cp.distanceTo(prevWorld)*0.95:0);
          if(score<bestScore){bestScore=score;bestVis=cp;}
        }
      }
      if(cacheKey&&this._visAnchorCache&&bestVis)this._visAnchorCache.set(cacheKey,{pt:bestVis.clone(),mode:'alt',occluded:0});
      return bestVis||anc;
    }

    _resolveStagePointer(stageInfo, parts, positions, partMeshes, opaqueList, vw, vh) {
      if (!stageInfo || !parts.length) return null;
      const escXml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const projectPt = v3 => {
        if (!v3) return null;
        const pr = v3.clone().project(this.camera);
        if (Math.abs(pr.z) > 1 || Math.abs(pr.x) > 0.98 || Math.abs(pr.y) > 0.98) return null;
        return [(pr.x + 1) * vw / 2, (1 - pr.y) * vh / 2];
      };
      const SYN = [
        [/^(band|mark|tracer|stripe|trace)/i, ['금색 띠', '띠', '표식', '표점', '자취', '추적']],
        [/^(plug|mandrel|core)/i, ['플러그', '심봉', '맨드렐', '중자', '코어']],
        [/^(die|mold|chamber|housing|barrel|container)/i, ['다이', '금형', '주형', '용기', '배럴', '접합실']],
        [/^(tube|workpiece|billet|stock|strip|sheet|blank|part|casting|specimen|strand|exit|input)/i, ['관', '소재', '빌릿', '봉', '시편', '성형품', '주물', '원판', '압출물', '판']],
        [/^(ram|plunger|punch|piston|seal)/i, ['램', '플런저', '펀치', '피스톤']],
        [/^(tool|cutter|hob|wheel|skewroll|workroll|roll|pierce)/i, ['공구', '절삭날', '날', '호브', '숫돌', '롤']],
        [/^(ejector|pin)/i, ['이젝터', '핀', '취출']],
        [/^(dmz)/i, ['정체', '사역대', '쐐기']],
        [/^(crack|crackfront)/i, ['균열', '선단', '전선']],
        [/^(bolt|nut|screw|key|ring|hub|shaft|gear|planet|sun|carrier|shoe|drum|spring)/i, ['볼트', '너트', '스크루', '나사', '키', '멈춤링', '링', '허브', '축', '기어', '슈', '드럼', '스프링']]
      ];
      const titleStr = String(stageInfo.title || ''), descStr = String(stageInfo.desc || '');
      const hay = titleStr + ' ' + descStr;

      if (stageInfo.target) {
        if (typeof stageInfo.target === 'string') {
          const p = parts.find(x => x.id === stageInfo.target);
          if (p && positions[p.id]) {
            const v3 = this._resolvePartAnchor(p.id, positions[p.id], partMeshes.get(p.id), opaqueList, true);
            const xy = projectPt(v3);
            if (xy) return { sx: xy[0], sy: xy[1], part: p, label: escXml(p.name) };
          }
        } else if (Array.isArray(stageInfo.target) && stageInfo.target.length === 3 && stageInfo.target.every(Number.isFinite)) {
          const v3 = new T.Vector3(stageInfo.target[0], stageInfo.target[1], stageInfo.target[2]);
          const xy = projectPt(v3);
          if (xy) {
            let bestP = null, bestD = 0.95;
            for (const p of parts) {
              const raw = positions[p.id];
              if (!raw) continue;
              const d = v3.distanceTo(new T.Vector3(raw[0], raw[1], raw[2]));
              if (d < bestD) { bestD = d; bestP = p; }
            }
            return { sx: xy[0], sy: xy[1], part: bestP, label: bestP ? escXml(bestP.name) : '' };
          }
        }
      }

      let best = null, bestScore = -1;
      for (const p of parts) {
        if (!positions[p.id]) continue;
        const v3 = this._resolvePartAnchor(p.id, positions[p.id], partMeshes.get(p.id), opaqueList, true);
        const xy = projectPt(v3);
        if (!xy) continue;
        let score = 0;
        const cleanName = String(p.name || '').replace(/^([AB]\s*·\s*)/, '').trim();
        const segs = cleanName.split(/[()·/\s]+/).filter(Boolean);
        if (cleanName && titleStr.includes(cleanName)) score += 42;
        else if (cleanName && descStr.includes(cleanName)) score += 28;
        for (const sg of segs) {
          if (sg.length < 1) continue;
          if (titleStr.includes(sg)) score += sg.length >= 2 ? 20 : 11;
          if (descStr.includes(sg)) score += sg.length >= 2 ? 13 : 7;
        }
        for (const [re, words] of SYN) {
          if (re.test(p.id)) {
            for (const w of words) {
              if (titleStr.includes(w)) score += 16;
              else if (descStr.includes(w)) score += 10;
            }
          }
        }
        const roleWords = String(p.role || '').split(/[^가-힣A-Za-z0-9]+/).filter(w => w.length >= 2 && !/^(입니다|보여|방향|위치|비교|기준|같은|경우|통해|위해|부분|모형)$/.test(w));
        for (const rw of roleWords) {
          if (hay.includes(rw)) score += 3;
        }
        if (score > bestScore) {
          bestScore = score;
          best = { sx: xy[0], sy: xy[1], part: p, label: escXml(cleanName) };
        }
      }
      if (best && bestScore > 0) return best;
      const fb = parts[(stageInfo.index || 0) % parts.length];
      if (fb && positions[fb.id]) {
        const v3 = this._resolvePartAnchor(fb.id, positions[fb.id], partMeshes.get(fb.id), opaqueList, true);
        const xy = projectPt(v3);
        if (xy) return { sx: xy[0], sy: xy[1], part: fb, label: escXml(String(fb.name || '').replace(/^([AB]\s*·\s*)/, '')) };
      }
      return best;
    }

    _buildEngineeringAnnotations(mount,state,stageInfo,ptr,parts,positions,partMeshes,vw,vh,placed,sideKey,preItems,allowCacheWrite=true,pinHalos=[]) {
      const escXml=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const fmtSvgTxt=s=>window.SVG2D?.fmtSvgTextInner?window.SVG2D.fmtSvgTextInner(escXml(s)):escXml(s);
      const visLen=s=>String(s||'').replace(/_(\([^)]+\)|[A-Za-zα-ωΑ-Ω0-9∞+-]+)/g,(_,x)=>x.replace(/^\(|\)$/g,'')).replace(/\^(\([^)]+\)|[A-Za-z0-9.−+-]+)/g,(_,x)=>x.replace(/^\(|\)$/g,'')).length;
      const proj=v=>{
        const vec=Array.isArray(v)?new T.Vector3(v[0],v[1],v[2]):v;
        if(!vec)return null;
        const p=vec.clone().project(this.camera);
        if(!Number.isFinite(p.x)||Math.abs(p.z)>1||Math.abs(p.x)>1.08||Math.abs(p.y)>1.08)return null;
        return [(p.x+1)*vw/2,(1-p.y)*vh/2];
      };
      const isCompact=vw<420;
      const fontSz=isCompact?10.2:11.2;
      const charW=isCompact?7.6:8.3;
      const pillH=isCompact?19.5:21;
      const placedBoxes=[];
      const pickTagBox=(ax,ay,tw,th,prefCands,slotKey,isPin=false)=>{
        const cache=this._pinSlotCache||(this._pinSlotCache=new Map());
        const prevIdx=slotKey?cache.get(slotKey):undefined;
        const allCands=[...prefCands];
        for(const rad of [22,36,52,68,86,108]){
          for(let k=0;k<12;k++){
            const ang=k*(Math.PI/6);
            allCands.push([ax+rad*Math.cos(ang)-tw/2,ay+rad*Math.sin(ang)-th/2]);
          }
        }
        const maxX=Math.max(6,vw-tw-6),maxY=Math.max(6,vh-th-6);
        let bestIdx=0,bestScore=-1e9,bx=Math.max(6,Math.min(maxX,ax-tw/2)),by=Math.max(6,Math.min(maxY,ay-th-24));
        allCands.forEach(([cx0,cy0],idx)=>{
          const rx=Math.max(6,Math.min(maxX,cx0)),ry=Math.max(6,Math.min(maxY,cy0));
          let clear=999,boxPenalty=0;
          for(const [px,py] of placed){
            const dx=Math.max(rx-px,0,px-(rx+tw)),dy=Math.max(ry-py,0,py-(ry+th));
            const d=Math.hypot(dx,dy);
            if(d<13)boxPenalty+=450;
            clear=Math.min(clear,d);
          }
          for(const [hx,hy] of pinHalos){
            const dx=Math.max(rx-hx,0,hx-(rx+tw)),dy=Math.max(ry-hy,0,hy-(ry+th));
            const dPin=Math.hypot(dx,dy);
            if(dPin<12.5)boxPenalty+=480;
            clear=Math.min(clear,dPin);
          }
          for(const [x0,y0,x1,y1] of placedBoxes){
            const ovX=Math.min(rx+tw+5,x1+5)-Math.max(rx-5,x0-5);
            const ovY=Math.min(ry+th+5,y1+5)-Math.max(ry-5,y0-5);
            if(ovX>0&&ovY>0){
              boxPenalty+=900+ovX*ovY*0.5;
              clear=0;
            }else{
              const dx=Math.max(rx-x1,0,x0-(rx+tw)),dy=Math.max(ry-y1,0,y0-(ry+th));
              clear=Math.min(clear,Math.hypot(dx,dy));
            }
          }
          const dEdge=Math.hypot(Math.max(rx-ax,0,ax-(rx+tw)),Math.max(ry-ay,0,ay-(ry+th)));
          if(isPin&&dEdge<12.5)boxPenalty+=480;
          const dAnchor=Math.hypot(rx+tw/2-ax,ry+th/2-ay);
          if(dAnchor<15)boxPenalty+=360;
          const stickBonus=(prevIdx===idx&&boxPenalty===0&&clear>=12)?14:0;
          const farPenalty=dAnchor>88?(dAnchor-88)*3.0:0;
          const score=Math.min(clear,16)*1.4-dAnchor*0.78-farPenalty-boxPenalty+stickBonus;
          if(score>bestScore){bestScore=score;bestIdx=idx;bx=rx;by=ry;}
        });
        if(slotKey&&allowCacheWrite)cache.set(slotKey,bestIdx);
        placedBoxes.push([bx,by,bx+tw,by+th]);
        return [bx,by];
      };

      const pills=[];
      const drawPill=(bx,by,tw,th,textStr,borderCol='#f59e0b',textCol='#fde68a',ax=null,ay=null)=>{
        const ancAttrs=(ax!==null&&ay!==null)?' data-ax="'+ax.toFixed(1)+'" data-ay="'+ay.toFixed(1)+'"':'';
        const txtY=by+(isCompact?13.6:14.5);
        pills.push('<rect x="'+bx.toFixed(1)+'" y="'+by.toFixed(1)+'" width="'+tw.toFixed(1)+'" height="'+th.toFixed(1)+'" rx="5.5"'+ancAttrs+' fill="rgba(11,22,34,0.95)" stroke="'+borderCol+'" stroke-width="1.25"/>'
          +'<text x="'+(bx+tw/2).toFixed(1)+'" y="'+txtY.toFixed(1)+'" fill="'+textCol+'" font-size="'+fontSz+'" font-weight="750" text-anchor="middle">'+fmtSvgTxt(textStr)+'</text>');
        return '';
      };

      const drawLeader=(ax,ay,bx,by,tw,th,col)=>{
        const lx=Math.max(bx,Math.min(bx+tw,ax));
        const ly=Math.max(by,Math.min(by+th,ay));
        const d=Math.hypot(ax-lx,ay-ly);
        if(d<=16)return '';
        return '<line x1="'+lx.toFixed(1)+'" y1="'+ly.toFixed(1)+'" x2="'+ax.toFixed(1)+'" y2="'+ay.toFixed(1)+'" stroke="#ffffff" stroke-width="2.6" stroke-opacity="0.72"/>'
          +'<line x1="'+lx.toFixed(1)+'" y1="'+ly.toFixed(1)+'" x2="'+ax.toFixed(1)+'" y2="'+ay.toFixed(1)+'" stroke="'+col+'" stroke-width="1.25" stroke-dasharray="3 2.5"/>';
      };

      const arrowHead=(xTip,yTip,ux,uy,col,sz=6.4)=>{
        const bx=xTip-ux*sz,by=yTip-uy*sz,px=-uy*sz*0.52,py=ux*sz*0.52;
        return '<polygon points="'+xTip.toFixed(1)+','+yTip.toFixed(1)+' '+(bx+px).toFixed(1)+','+(by+py).toFixed(1)+' '+(bx-px).toFixed(1)+','+(by-py).toFixed(1)+'" fill="'+col+'"/>';
      };

      const renderDim=(item,idx)=>{
        const p1=proj(item.from),p2=proj(item.to);
        if(!p1||!p2)return '';
        const dx=p2[0]-p1[0],dy=p2[1]-p1[1],len=Math.hypot(dx,dy);
        if(len<14)return renderPin({at:item.from,label:item.label,color:item.color},idx);
        const ux=dx/len,uy=dy/len;
        let nx=-uy,ny=ux;
        const offMag=item.offset??26;
        if(item.preferUp!==false&&ny>0&&offMag>0){nx=-nx;ny=-ny;}
        const off=Math.abs(offMag)*(offMag<0?-1:1);
        if(offMag<0){nx=-uy;ny=ux;if(ny<0){nx=-nx;ny=-ny;}}
        const a1x=Math.max(10,Math.min(vw-10,p1[0]+nx*Math.abs(off))),a1y=Math.max(12,Math.min(vh-12,p1[1]+ny*Math.abs(off)));
        const a2x=Math.max(10,Math.min(vw-10,p2[0]+nx*Math.abs(off))),a2y=Math.max(12,Math.min(vh-12,p2[1]+ny*Math.abs(off)));
        const dLx=a2x-a1x,dLy=a2y-a1y,dLen=Math.hypot(dLx,dLy)||1,dux=dLx/dLen,duy=dLy/dLen;
        const col=item.color||'#38bdf8',txtCol=item.textColor||'#e0f2fe';
        let s='<line x1="'+p1[0].toFixed(1)+'" y1="'+p1[1].toFixed(1)+'" x2="'+(a1x+nx*4).toFixed(1)+'" y2="'+(a1y+ny*4).toFixed(1)+'" stroke="#ffffff" stroke-width="2.4" stroke-opacity="0.65"/>'
          +'<line x1="'+p2[0].toFixed(1)+'" y1="'+p2[1].toFixed(1)+'" x2="'+(a2x+nx*4).toFixed(1)+'" y2="'+(a2y+ny*4).toFixed(1)+'" stroke="#ffffff" stroke-width="2.4" stroke-opacity="0.65"/>'
          +'<line x1="'+p1[0].toFixed(1)+'" y1="'+p1[1].toFixed(1)+'" x2="'+(a1x+nx*4).toFixed(1)+'" y2="'+(a1y+ny*4).toFixed(1)+'" stroke="'+col+'" stroke-width="1.15" stroke-opacity="0.9"/>'
          +'<line x1="'+p2[0].toFixed(1)+'" y1="'+p2[1].toFixed(1)+'" x2="'+(a2x+nx*4).toFixed(1)+'" y2="'+(a2y+ny*4).toFixed(1)+'" stroke="'+col+'" stroke-width="1.15" stroke-opacity="0.9"/>'
          +'<line x1="'+a1x.toFixed(1)+'" y1="'+a1y.toFixed(1)+'" x2="'+a2x.toFixed(1)+'" y2="'+a2y.toFixed(1)+'" stroke="#ffffff" stroke-width="3.2" stroke-opacity="0.8"/>'
          +'<line x1="'+a1x.toFixed(1)+'" y1="'+a1y.toFixed(1)+'" x2="'+a2x.toFixed(1)+'" y2="'+a2y.toFixed(1)+'" stroke="'+col+'" stroke-width="1.6"/>'
          +arrowHead(a1x,a1y,-dux,-duy,col,6.2)+arrowHead(a2x,a2y,dux,duy,col,6.2)
          +'<circle cx="'+p1[0].toFixed(1)+'" cy="'+p1[1].toFixed(1)+'" r="2.4" fill="'+col+'"/>'
          +'<circle cx="'+p2[0].toFixed(1)+'" cy="'+p2[1].toFixed(1)+'" r="2.4" fill="'+col+'"/>';
        if(item.label){
          const mx=(a1x+a2x)/2,my=(a1y+a2y)/2;
          const tw=Math.min(Math.max(46,vw-14),Math.max(50,visLen(item.label)*charW+16)),th=pillH;
          const cands=[[mx-tw/2,my-th/2],[mx-tw/2+nx*18,my-th/2+ny*18],[mx+12,my-th-6],[mx-tw-12,my-th-6]];
          const [bx,by]=pickTagBox(mx,my,tw,th,cands,sideKey+':dim:'+idx);
          s+=drawLeader(mx,my,bx,by,tw,th,col)+drawPill(bx,by,tw,th,item.label,col,txtCol,mx,my);
        }
        return s;
      };

      const renderDatum=(item,idx)=>{
        const b1=proj(item.baseFrom),b2=proj(item.baseTo);
        if(!b1||!b2)return '';
        const col=item.color||'#2dd4bf',txtCol=item.textColor||'#ccfbf1';
        let s='<line x1="'+b1[0].toFixed(1)+'" y1="'+b1[1].toFixed(1)+'" x2="'+b2[0].toFixed(1)+'" y2="'+b2[1].toFixed(1)+'" stroke="#ffffff" stroke-width="3.0" stroke-opacity="0.72"/>'
          +'<line x1="'+b1[0].toFixed(1)+'" y1="'+b1[1].toFixed(1)+'" x2="'+b2[0].toFixed(1)+'" y2="'+b2[1].toFixed(1)+'" stroke="'+col+'" stroke-width="1.55" stroke-dasharray="6 3.5"/>';
        let refX=b2[0],refY=b2[1];
        if(item.basePt&&item.currPt){
          const pb=proj(item.basePt),pc=proj(item.currPt);
          if(pb&&pc){
            refX=pb[0];refY=pb[1];
            const dy=pc[1]-pb[1],dx=pc[0]-pb[0],dist=Math.hypot(dx,dy);
            s+='<circle cx="'+pc[0].toFixed(1)+'" cy="'+pc[1].toFixed(1)+'" r="4.2" fill="#f59e0b" stroke="#ffffff" stroke-width="1.5"/>';
            if(dist>5){
              const ux=dx/dist,uy=dy/dist;
              s+='<line x1="'+pb[0].toFixed(1)+'" y1="'+pb[1].toFixed(1)+'" x2="'+pc[0].toFixed(1)+'" y2="'+pc[1].toFixed(1)+'" stroke="#f59e0b" stroke-width="2.0"/>'
                +arrowHead(pc[0],pc[1],ux,uy,'#f59e0b',5.8);
            }
          }
        }
        if(item.label){
          const rightEnd=b2[0]>=b1[0]?b2:b1,leftEnd=b2[0]>=b1[0]?b1:b2;
          const tw=Math.min(Math.max(46,vw-14),Math.max(58,visLen(item.label)*charW+16)),th=pillH;
          const cands=[
            [rightEnd[0]+8,rightEnd[1]-th/2],[leftEnd[0]-tw-8,leftEnd[1]-th/2],
            [rightEnd[0]-tw,rightEnd[1]-th-8],[leftEnd[0],leftEnd[1]-th-8]
          ];
          const [bx,by]=pickTagBox(refX,refY,tw,th,cands,sideKey+':dat:'+idx);
          s+=drawLeader(refX,refY,bx,by,tw,th,col)+drawPill(bx,by,tw,th,item.label,col,txtCol,refX,refY);
        }
        return s;
      };

      const renderVector=(item,idx)=>{
        const p1=proj(item.from),p2=proj(item.to);
        if(!p1||!p2)return '';
        const dx=p2[0]-p1[0],dy=p2[1]-p1[1],len=Math.hypot(dx,dy);
        if(len<8)return renderPin({at:item.to||item.from,label:item.label,color:'#f97316'},idx);
        const ux=dx/len,uy=dy/len,col=item.color||'#f97316',txtCol=item.textColor||'#ffedd5';
        let s='';
        if(item.drawArrow!==false){
          s+='<line x1="'+p1[0].toFixed(1)+'" y1="'+p1[1].toFixed(1)+'" x2="'+(p2[0]-ux*5).toFixed(1)+'" y2="'+(p2[1]-uy*5).toFixed(1)+'" stroke="#ffffff" stroke-width="3.8" stroke-opacity="0.78" stroke-linecap="round"/>'
            +'<line x1="'+p1[0].toFixed(1)+'" y1="'+p1[1].toFixed(1)+'" x2="'+(p2[0]-ux*5).toFixed(1)+'" y2="'+(p2[1]-uy*5).toFixed(1)+'" stroke="'+col+'" stroke-width="2.2" stroke-linecap="round"/>'
            +arrowHead(p2[0],p2[1],ux,uy,col,7.4);
        }else{
          s+='<circle cx="'+p2[0].toFixed(1)+'" cy="'+p2[1].toFixed(1)+'" r="4.0" fill="'+col+'" stroke="#ffffff" stroke-width="1.4"/>';
        }
        if(item.label){
          const tw=Math.min(Math.max(46,vw-14),Math.max(54,visLen(item.label)*charW+16)),th=pillH;
          const cands=[
            [p2[0]+10,p2[1]-th/2],[p2[0]-tw/2,p2[1]-th-10],
            [p2[0]-tw/2,p2[1]+10],[p1[0]-tw-10,p1[1]-th/2]
          ];
          const [bx,by]=pickTagBox(p2[0],p2[1],tw,th,cands,sideKey+':vec:'+idx);
          s+=drawLeader(p2[0],p2[1],bx,by,tw,th,col)+drawPill(bx,by,tw,th,item.label,col,txtCol,p2[0],p2[1]);
        }
        return s;
      };

      const renderPin=(item,idx)=>{
        const pt=item.screenPt||proj(item.at);
        if(!pt)return '';
        const tx=Math.min(vw-14,Math.max(14,pt[0])),ty=Math.min(vh-14,Math.max(14,pt[1]));
        const col=item.color||'#f59e0b',txtCol=item.textColor||'#fde68a';
        let s='<circle cx="'+tx.toFixed(1)+'" cy="'+ty.toFixed(1)+'" r="9.5" fill="rgba(245,158,11,0.16)" stroke="'+col+'" stroke-width="1.8"/>'
          +'<circle cx="'+tx.toFixed(1)+'" cy="'+ty+'" r="3.8" fill="'+col+'" stroke="#ffffff" stroke-width="1.5"/>';
        if(item.label){
          const tw=Math.min(Math.max(46,vw-14),Math.max(52,visLen(item.label)*charW+16)),th=pillH;
          const cands=[
            [tx+18,ty-th-14],[tx-tw-18,ty-th-14],
            [tx+18,ty+14],[tx-tw-18,ty+14],
            [tx-tw/2,ty-th-20],[tx-tw/2,ty+18]
          ];
          const [bx,by]=pickTagBox(tx,ty,tw,th,cands,sideKey+':pin:'+idx,true);
          const lx=Math.max(bx,Math.min(bx+tw,tx)),ly=Math.max(by,Math.min(by+th,ty));
          const dx=tx-lx,dy=ty-ly,dist=Math.hypot(dx,dy)||1;
          const endX=tx-(dx/dist)*9.5,endY=ty-(dy/dist)*9.5;
          s='<line x1="'+lx.toFixed(1)+'" y1="'+ly.toFixed(1)+'" x2="'+endX.toFixed(1)+'" y2="'+endY.toFixed(1)+'" stroke="#ffffff" stroke-width="3.0" stroke-opacity="0.8"/>'
            +'<line x1="'+lx.toFixed(1)+'" y1="'+ly.toFixed(1)+'" x2="'+endX.toFixed(1)+'" y2="'+endY.toFixed(1)+'" stroke="'+col+'" stroke-width="1.55"/>'
            +s+drawPill(bx,by,tw,th,item.label,col,txtCol,tx,ty);
        }
        return s;
      };

      // 1. Check scene-provided custom engineering annotations first
      let items=preItems;
      if(items===undefined){
        items=null;
        if(this.activeSpec?.annotations){
          try{items=this.activeSpec.annotations(state,stageInfo);}catch(e){items=null;}
        }
      }

      // 2. Otherwise synthesize domain-appropriate engineering visual idiom (dim / datum / vector / pin) from 3D geometry & live readouts
      if(!items||!items.length){
        items=[];
        if(ptr){
          const hay=((stageInfo?.title||'')+' '+(stageInfo?.desc||'')).toLowerCase();
          const ros=(stageInfo?.readouts||[]).filter(([k,v])=>k&&v);
          const pickRo=re=>{
            const hit=ros.find(([k])=>re.test(k));
            return hit?hit[0]+' '+hit[1]:'';
          };
          const pid=ptr.part?.id;
          const own=(pid&&partMeshes.get(pid))||[];
          const solidOwn=own.filter(m=>{
            for(let c=m;c;c=c.parent){
              if(c.userData&&(c.userData.isArrow||c.userData.isHelper||c.userData.isEdge))return false;
            }
            return m.isMesh;
          });
          const wb=new T.Box3();
          solidOwn.forEach(m=>{
            if(!m.geometry.boundingBox)m.geometry.boundingBox=new T.Box3().setFromBufferAttribute(m.geometry.attributes.position);
            wb.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
          });
          const hasBox=!wb.isEmpty();
          const bCenter=new T.Vector3(),bSize=new T.Vector3();
          if(hasBox){wb.getCenter(bCenter);wb.getSize(bSize);}

          const isDatum=/진동|진폭|감쇠|동조|공진|위상|처짐|좌굴|선회|변위|고유모드|절점/.test(hay);
          const isDim=!isDatum&&/두께|지름|외경|내경|길이|간격|틈새|신장|마멸|vb|피치|반경|압하|직경|폭|깊이|표점|단면/.test(hay);
          const isVec=!isDatum&&!isDim&&/속도|가속|하중|힘|토크|모멘트|유속|분력|전단|회전|세차|반력|추력|압력|마하/.test(hay);

          if(isDatum&&hasBox){
            const dKey=sideKey+':'+(pid||'pt');
            if(!this._datumCache.has(dKey))this._datumCache.set(dKey,bCenter.clone());
            const eq=this._datumCache.get(dKey);
            const halfSpan=Math.max(0.9,Math.min(2.6,bSize.x*0.72||1.4));
            const metric=pickRo(/진폭|처짐|변위|전달률|증폭률|위상|속도비|고유/)||((ptr.part?.number?ptr.part.number+' · ':'')+(ptr.rawLabel||'기준선'));
            items.push({
              kind:'datum',
              baseFrom:[eq.x-halfSpan,eq.y,eq.z],
              baseTo:[eq.x+halfSpan,eq.y,eq.z],
              basePt:[bCenter.x,eq.y,bCenter.z],
              currPt:[bCenter.x,bCenter.y,bCenter.z],
              label:metric
            });
          }else if(isDim&&hasBox&&Math.max(bSize.x,bSize.y)>0.22){
            const vertical=/두께|지름|외경|내경|높이|깊이|반경|압하|직경/.test(hay)&&bSize.y>=0.18;
            const pFrom=vertical?[bCenter.x,wb.min.y,wb.max.z*0.5]:[wb.min.x,wb.max.y,bCenter.z];
            const pTo=vertical?[bCenter.x,wb.max.y,wb.max.z*0.5]:[wb.max.x,wb.max.y,bCenter.z];
            const metric=pickRo(/두께|지름|외경|내경|길이|간격|틈새|마멸|vb|피치|반경|압하|변형|신장/i)||ros[0]?.join(' ')||ptr.rawLabel||'';
            items.push({kind:'dim',from:pFrom,to:pTo,offset:vertical?26:24,label:metric});
          }else if(isVec){
            // Look for a visible 3D arrow mesh in the scene
            let bestArr=null,bestD=Infinity;
            const refW=hasBox?bCenter:(positions[pid]?new T.Vector3(...positions[pid]):new T.Vector3());
            mount.root.traverseVisible(o=>{
              if(o.userData?.isArrow&&o.isGroup){
                const wp=new T.Vector3();o.getWorldPosition(wp);
                const shaft=o.getObjectByName('shaft'),head=o.getObjectByName('head');
                if(shaft&&head){
                  const tip=new T.Vector3(0,(shaft.scale.y||0.5)+0.18,0).applyMatrix4(o.matrixWorld);
                  const d=wp.distanceTo(refW);
                  if(d<bestD){bestD=d;bestArr=[wp,tip];}
                }
              }
            });
            const metric=pickRo(/속도|하중|힘|토크|모멘트|압력|마하|세차|효율|응력/)||ros[0]?.join(' ')||ptr.rawLabel||'';
            if(bestArr&&bestD<4.2){
              items.push({kind:'vector',from:bestArr[0],to:bestArr[1],drawArrow:false,label:metric});
            }else{
              items.push({kind:'pin',screenPt:[ptr.sx,ptr.sy],label:metric||((ptr.part?.number?ptr.part.number+' · ':'')+(ptr.rawLabel||'')),color:'#f97316'});
            }
          }else{
            const lbl=(ptr.part?.number?ptr.part.number+' · ':'')+(ptr.rawLabel||'');
            items.push({kind:'pin',screenPt:[ptr.sx,ptr.sy],label:lbl});
          }
        }
      }

      const KIND_BADGE={dim:'|<->| 치수선',datum:'╌╌ 기준선·변위',vector:'──▶ 속도·힘',pin:'◎ 국소 표시'};
      const primaryKind=items[0]?.kind||'pin';
      let svgOut='';
      items.forEach((it,idx)=>{
        if(it.kind==='dim')svgOut+=renderDim(it,idx);
        else if(it.kind==='datum')svgOut+=renderDatum(it,idx);
        else if(it.kind==='vector')svgOut+=renderVector(it,idx);
        else svgOut+=renderPin(it,idx);
      });
      // Ensure at least one circle exists in g.hud-pointer for HUD presence verification
      if(svgOut&&!svgOut.includes('<circle')&&ptr){
        svgOut+='<circle cx="'+ptr.sx.toFixed(1)+'" cy="'+ptr.sy.toFixed(1)+'" r="3.2" fill="#f59e0b" opacity="0.85"/>';
      }
      return {svg:svgOut,pillsSvg:pills.join(''),kindLabel:KIND_BADGE[primaryKind]||'◎ 국소 표시'};
    }

    updateAndRender(stateA, stateB, stageA = null, stageB = null) {
      if (!this.resize()) return;
      const w=this.width,h=this.height;
      const both=!!(this.dual&&this.mountedB&&stateB);
      this.stacked=both&&w<620;
      this.canvas.parentElement.classList.toggle('stacked',this.stacked);
      const vw=both&&!this.stacked?Math.floor(w/2):w,vh=this.stacked?Math.floor(h/2):h;
      const sizeKey=vw+'x'+vh+':'+(this.stacked?1:0)+':'+(both?1:0);
      if(this._lastSizeKey!==sizeKey){
        this._lastSizeKey=sizeKey;
        this.clearHudCaches();
      }
      this._syncCamera(vw/vh);
      this.renderer.setClearColor(0x000000,0);
      this.partMap=new Map();
      this.pointedPartA=null;
      this.pointedPartB=null;
      const labels=new Set();
      const numbers=new Set();
      const nextNumber=()=>{let i=1;while(numbers.has(i))i++;return i};
      let hud='';
      let hudTop='';
      const pane=(scene,mount,state,x,y,stageInfo,isPaneA)=>{
        const sideKey=isPaneA?'A':'B';
        const allowCacheWrite=vw>=80&&vh>=80;
        mount.update?.({...state,showLabels:this.showLabels||!!this.selectedPart});
        const {parts,anchors:positions,partMeshes,opaqueList}=this._paneParts(mount,state,sideKey);
        for(const part of this.partMap.values()){
          if(part.assigned)continue;
          if(numbers.has(part.number))part.number=nextNumber();
          numbers.add(part.number);
          part.assigned=true;
        }
        this.renderer.setViewport(x,h-y-vh,vw,vh);
        this.renderer.setScissor(x,h-y-vh,vw,vh);
        this.renderer.clear(true,true,true);
        this.renderer.render(scene,this.camera);

        const ptr=stageInfo?this._resolveStagePointer(stageInfo,parts,positions,partMeshes,opaqueList,vw,vh):null;
        if(ptr)ptr.rawLabel=String(ptr.part?.name||ptr.label||'').replace(/^([AB]\s*·\s*)/,'').trim();
        if(isPaneA)this.pointedPartA=ptr?.part||null;
        else this.pointedPartB=ptr?.part||null;

        // Pre-fetch scene annotations once so badges can gently clear pin halo rings
        let preItems=null;
        if(stageInfo&&this.activeSpec?.annotations){
          try{preItems=this.activeSpec.annotations(state,stageInfo);}catch(e){preItems=null;}
        }
        const pinHalos=[];
        if(Array.isArray(preItems)){
          for(const it of preItems){
            if(!it||it.kind!=='pin')continue;
            if(Array.isArray(it.screenPt)&&it.screenPt.length===2){
              pinHalos.push(it.screenPt);
            }else if(it.at){
              const v=Array.isArray(it.at)?new T.Vector3(it.at[0],it.at[1],it.at[2]):it.at;
              if(v){
                const pp=v.clone().project(this.camera);
                if(Number.isFinite(pp.x)&&Math.abs(pp.z)<=1&&Math.abs(pp.x)<=1.08&&Math.abs(pp.y)<=1.08){
                  pinHalos.push([(pp.x+1)*vw/2,(1-pp.y)*vh/2]);
                }
              }
            }
          }
        }
        const clearsPinHalo=(tx,ty)=>pinHalos.every(([hx,hy])=>Math.hypot(tx-hx,ty-hy)>=28);

        const placed=[];
        let badgeHud='';
        if(this.showLabels||this.selectedPart){
          if(this.focusActive&&this.showLabels&&!this.selectedPart){
            for(const p of parts)labels.add(p.id);
          }else{
            const bCache=this._badgeOffsets||(this._badgeOffsets=new Map());
            const candidates=parts.filter(p=>positions[p.id]&&(this.showLabels||this.selectedPart===p.id));
            for(const p of candidates){
              const isSel=this.selectedPart===p.id;
              const isPtr=ptr?.part?.id===p.id;
              const bKey=sideKey+':'+p.id;
              const resolved=this._resolvePartAnchor(p.id,positions[p.id],partMeshes.get(p.id),opaqueList,isSel,allowCacheWrite?bKey:'');
              if(!resolved)continue;
              const curP=state.p??state.progress??0;
              const pPrevCache=this._badgeAnchorCache||(this._badgeAnchorCache=new Map());
              const prevRec=pPrevCache.get(bKey);
              if(prevRec&&!isSel&&Math.abs(curP-prevRec.p)<=0.045){
                const dJump=resolved.distanceTo(prevRec.pt);
                if(dJump>0.28){
                  resolved.lerpVectors(prevRec.pt,resolved,0.25);
                }
              }
              if(allowCacheWrite)pPrevCache.set(bKey,{pt:resolved.clone(),p:curP});
              const pt=resolved.clone().project(this.camera);
              if(Math.abs(pt.z)>1||Math.abs(pt.x)>1||Math.abs(pt.y)>1)continue;
              const sx=(pt.x+1)*vw/2,sy=(1-pt.y)*vh/2;
              const cx=Math.min(vw-17,Math.max(17,sx)),cy=Math.min(vh-17,Math.max(17,sy));
              const bScreenPrev=this._badgeScreenCache||(this._badgeScreenCache=new Map());
              const prevScr=bScreenPrev.get(bKey);
              let bx=cx,by=cy,fit=false;
              // Temporal hysteresis: prefer keeping previous screen offset [ox, oy] smoothly, never lock far from part
              const prevOff=bCache.get(bKey);
              if(prevOff){
                const px0=cx+prevOff[0],py0=cy+prevOff[1];
                if(Math.hypot(px0-sx,py0-sy)<=72&&px0>=15&&px0<=vw-15&&py0>=15&&py0<=vh-15&&clearsPinHalo(px0,py0)&&placed.every(([u,v])=>Math.hypot(u-px0,v-py0)>=21.2)){
                  bx=px0;by=py0;fit=true;
                }
              }
              if(!fit){
                let bestDistPrev=Infinity;
                for(const [minSep,checkHalo] of [[27,true],[24,true],[21.5,true],[21.5,false]]){
                  for(let r=0;r<=160;r+=13){
                    for(let i=0;i<24;i++){
                      const a=i*Math.PI/12,tx=cx+r*Math.cos(a),ty=cy+r*Math.sin(a);
                      if(tx<15||tx>vw-15||ty<15||ty>vh-15)continue;
                      if(checkHalo&&!clearsPinHalo(tx,ty))continue;
                      if(placed.every(([u,v])=>Math.hypot(u-tx,v-ty)>=minSep)){
                        const dPrev=prevOff&&Math.hypot(prevOff[0],prevOff[1])<=72?Math.hypot((tx-cx)-prevOff[0],(ty-cy)-prevOff[1]):r;
                        if(dPrev<bestDistPrev){
                          bestDistPrev=dPrev;bx=tx;by=ty;fit=true;
                          if(!prevOff)break;
                        }
                      }
                    }
                    if(fit&&!prevOff)break;
                  }
                  if(fit)break;
                }
              }
              if(!fit)continue;
              // During continuous playback (Δp <= 0.045), glide toward target with <= 18.5px step (snap if > 80px stale)
              if(prevScr&&!isSel&&Math.abs(curP-prevScr.p)<=0.045){
                const dScr=Math.hypot(bx-prevScr.x,by-prevScr.y);
                if(dScr>18.5&&dScr<=80){
                  const sf=18.0/dScr;
                  const sx1=prevScr.x+(bx-prevScr.x)*sf,sy1=prevScr.y+(by-prevScr.y)*sf;
                  if(sx1>=15&&sx1<=vw-15&&sy1>=15&&sy1<=vh-15&&placed.every(([u,v])=>Math.hypot(u-sx1,v-sy1)>=21.0)){
                    bx=sx1;by=sy1;
                  }else{
                    let bestX=bx,bestY=by,bestGoalDist=Infinity,foundDetour=false;
                    for(const r of [6,12,17.5,20.5]){
                      for(let i=0;i<24;i++){
                        const a=i*Math.PI/12,tx=prevScr.x+r*Math.cos(a),ty=prevScr.y+r*Math.sin(a);
                        if(tx<15||tx>vw-15||ty<15||ty>vh-15)continue;
                        if(placed.every(([u,v])=>Math.hypot(u-tx,v-ty)>=20.8)){
                          const gd=Math.hypot(tx-bx,ty-by);
                          if(gd<bestGoalDist){bestGoalDist=gd;bestX=tx;bestY=ty;foundDetour=true;}
                        }
                      }
                    }
                    if(foundDetour){bx=bestX;by=bestY;}
                  }
                }
              }
              if(allowCacheWrite){
                bScreenPrev.set(bKey,{x:bx,y:by,p:curP});
                bCache.set(bKey,[bx-cx,by-cy]);
              }
              placed.push([bx,by]);labels.add(p.id);
              const color=isSel?'#d97706':isPtr?'#b45309':'#0f172a';
              const strokeCol=isPtr&&!isSel?'#fde68a':'#ffffff';
              const lead=Math.hypot(sx-bx,sy-by)>13
                ? '<path d="M'+sx+' '+sy+'L'+bx+' '+by+'" stroke="#ffffff" stroke-width="3.2" stroke-opacity="0.72"/>'
                  +'<path d="M'+sx+' '+sy+'L'+bx+' '+by+'" stroke="'+color+'" stroke-width="1.4"/>'
                : '';
              badgeHud+='<g transform="translate('+x+','+y+')" data-label="'+p.number+'">'+lead+
              '<circle cx="'+bx+'" cy="'+by+'" r="11" stroke="'+strokeCol+'" stroke-width="1.9" fill="'+color+'"/>'+
              '<text x="'+bx+'" y="'+(by+4)+'" fill="#ffffff" font-weight="800" text-anchor="middle" font-size="12">'+p.number+'</text></g>';
            }
          }
        }

        const annot=stageInfo?this._buildEngineeringAnnotations(mount,state,stageInfo,ptr,parts,positions,partMeshes,vw,vh,placed,sideKey,preItems??undefined,allowCacheWrite,pinHalos):{svg:'',kindLabel:''};
        if(isPaneA&&typeof document!=='undefined'){
          const capTarget=document.getElementById('cap-target');
          if(capTarget){
            capTarget.hidden=!annot.svg;
            if(annot.svg&&capTarget.textContent!==annot.kindLabel)capTarget.textContent=annot.kindLabel;
          }
        }
        if(annot.svg){
          hud+='<g transform="translate('+x+','+y+')" class="hud-pointer">'+annot.svg+'</g>';
        }
        hud+=badgeHud;
        if(annot.pillsSvg){
          hudTop+='<g transform="translate('+x+','+y+')" class="hud-pointer">'+annot.pillsSvg+'</g>';
        }
      };
      pane(this.sceneA,this.mountedA,stateA,0,0,stageA,true);
      if(both)pane(this.sceneB,this.mountedB,stateB,this.stacked?0:w-vw,this.stacked?h-vh:0,stageB||stageA,false);
      hud+=hudTop;
      if(!this.partMap.has(this.selectedPart))this.selectedPart=null;
      this.availableParts=Array.from(this.partMap.values(),p=>({
        ...p,name:both&&p.side!=='AB'?p.side+' · '+p.name:p.name
      }));
      this.labelParts=this.availableParts.filter(p=>labels.has(p.id));
      this.hudSvg.setAttribute('viewBox','0 0 '+w+' '+h);
      if(this.lastHUD!==hud)this.hudSvg.innerHTML=this.lastHUD=hud;
    }
    // Offscreen on-demand thumbnail snapshot using the SINGLE shared WebGLRenderer (no extra WebGL context!)
    captureThumb(spec) {
      if (this.thumbCache.has(spec.id)) return this.thumbCache.get(spec.id);
      const tw = 384, th = 240;
      const savedW = this.width, savedH = this.height;
      const savedDual = this.dual;
      const savedOrtho = this.useOrtho;
      const savedYaw = this.yaw, savedPitch = this.pitch, savedDist = this.dist, savedSpan = this.baseSpan;
      const savedTarget = this.target.clone();
      const savedRatio = this.renderer.getPixelRatio();

      const tempScene = new T.Scene();
      if (this.envRT) tempScene.environment = this.envRT.texture;
      makeLights(tempScene, false);
      const grid = makeStudioFloor();
      grid.visible = spec.showGrid !== false;
      tempScene.add(grid);

      const v0 = spec.variants[0];
      const ctx = {
        variantIndex: 0,
        variantId: v0.id,
        params: Object.assign({}, getDefaultParams(spec), v0.presetParams || {}),
        cutaway: spec.thumbCutaway??spec.defaultCutaway??!!spec.hasCutaway
      };
      let mounted = null;
      let dataUrl = '';
      try {
        mounted = spec.mount(ctx);
        tempScene.add(mounted.root);
        if (mounted.update) {
          const pThumb = spec.thumbAt !== undefined ? spec.thumbAt : 0.55;
          mounted.update(Object.assign({ p: pThumb, t: pThumb * (spec.period || 10) }, ctx));
        }
        this.useOrtho = false;
        this.setCameraFromSpec(spec);
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(tw, th, false);
        this._syncCamera(tw / th);
        this.renderer.setViewport(0, 0, tw, th);
        this.renderer.setScissor(0, 0, tw, th);
        this.renderer.setClearColor(0xe9eff5, 1);
        this.renderer.clear(true, true, true);
        this.renderer.render(tempScene, this.persp);
        dataUrl = this.canvas.toDataURL('image/webp', 0.80);
      } catch (e) {
        dataUrl = '';
      } finally {
        if (mounted) {
          tempScene.remove(mounted.root);
          try { if (mounted.dispose) mounted.dispose(); } catch (e) {}
          window.CAD.dispose(mounted.root);
        }
        this.useOrtho = savedOrtho;
        this.dual = savedDual;
        this.yaw = savedYaw; this.pitch = savedPitch; this.dist = savedDist; this.baseSpan = savedSpan;
        this.target.copy(savedTarget);
        this.renderer.setPixelRatio(savedRatio);
        this.renderer.setSize(savedW, savedH, false);
        this.width = savedW; this.height = savedH;
      }
      if (dataUrl) this.thumbCache.set(spec.id, dataUrl);
      return dataUrl;
    }

    _bindControls() {
      let dragging = false, moved = false, startX = 0, startY = 0, lastX = 0, lastY = 0;
      const c = this.canvas;
      c.addEventListener('pointerdown', e => {
        dragging = true; moved = false;
        startX = lastX = e.clientX; startY = lastY = e.clientY;
        try { c.setPointerCapture(e.pointerId); } catch (_) {}
      });
      c.addEventListener('pointermove', e => {
        if (!dragging) return;
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) moved = true;
        this.yaw -= dx * 0.0085;
        this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch + dy * 0.0075));
        this.invalidate?.();
      });
      c.addEventListener('pointerup', e => {
        if (!dragging) return;
        dragging = false;
        if (!moved) this._pickAt(e.clientX, e.clientY);
      });
      c.addEventListener('pointercancel', () => { dragging = false; });
      c.addEventListener('wheel', e => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 1.09 : 0.92;
        this.dist = Math.max(2.4, Math.min(26, this.dist * factor));
        this.invalidate?.();
      }, { passive: false });
      c.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') { this.yaw -= 0.14; e.preventDefault(); }
        else if (e.key === 'ArrowRight') { this.yaw += 0.14; e.preventDefault(); }
        else if (e.key === 'ArrowUp') { this.pitch = Math.min(1.4, this.pitch + 0.12); e.preventDefault(); }
        else if (e.key === 'ArrowDown') { this.pitch = Math.max(-1.4, this.pitch - 0.12); e.preventDefault(); }
        this.invalidate?.();
      });
    }

    _pickAt(clientX, clientY) {
      if (!this.mountedA) return;
      const rect = this.canvas.getBoundingClientRect();
      const vw=this.dual&&!this.stacked?rect.width/2:rect.width;
      const vh=this.stacked?rect.height/2:rect.height;
      const lx=clientX-rect.left,ly=clientY-rect.top;
      const inRight=this.dual&&(this.stacked?ly>=vh:lx>=vw);
      const nx=((inRight&&!this.stacked?lx-vw:lx)/vw)*2-1;
      const ny=1-((inRight&&this.stacked?ly-vh:ly)/vh)*2;
      this._syncCamera(vw/vh);
      this.raycaster.setFromCamera(new T.Vector2(nx, ny), this.camera);
      const targetRoot = inRight && this.mountedB ? this.mountedB.root : this.mountedA.root;
      const hits = this.raycaster.intersectObject(targetRoot, true);
      const resolvePartId = obj => {
        let cur = obj, pid = null;
        while (cur) {
          if (!cur.visible) return null;
          if (!pid && cur.userData && cur.userData.partId) pid = cur.userData.partId;
          cur = cur.parent;
        }
        return pid;
      };
      const isOpaqueHit = obj => {
        const m = obj.material;
        if (!m) return true;
        const arr = Array.isArray(m) ? m : [m];
        return arr.every(mm => !mm.transparent || (mm.opacity === undefined ? 1 : mm.opacity) > 0.55);
      };
      let picked = null;
      for (const pass of [true, false]) {
        const found = hits.find(({ object: o }) => {
          if (!o || o.userData?.isHelper || o.userData?.isEdge) return false;
          if (pass && !isOpaqueHit(o)) return false;
          return !!resolvePartId(o);
        });
        if (found) { picked = resolvePartId(found.object); break; }
      }
      this.onPickPart(picked === this.selectedPart ? null : picked);
    }
  }

  function getDefaultParams(spec) {
    const out = {};
    (spec.params || []).forEach(p => { out[p.key] = p.default; });
    return out;
  }

  window.Engine3D = Engine3D;
  window.getDefaultParams = getDefaultParams;
})();
