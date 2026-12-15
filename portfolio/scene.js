(() => {
  const stage = document.querySelector('.theater'), canvas = document.querySelector('#scene');
  const T = window.THREE;
  let renderer, visible = false, frame = 0, lost = false;
  function fallback(){
    lost = true;
    stage.classList.remove('ready');
    canvas.hidden = true;
  }
  try {
    const context = canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
    if (!context || !T) return fallback();
    renderer = new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  } catch { return fallback() }
  canvas.addEventListener('webglcontextlost',fallback);
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-3,3,3,-3,.1,60);
  const {sin,cos,PI} = Math, V = (x,y,z)=>new T.Vector3(x,y,z);
  const mix = T.MathUtils.lerp, step = T.MathUtils.smoothstep;
  const pmrem = new T.PMREMGenerator(renderer), room = new T.RoomEnvironment();
  scene.environment = pmrem.fromScene(room,.04).texture;
  scene.environmentIntensity = .43;
  room.dispose(); pmrem.dispose();
  const sun = new T.DirectionalLight(0xfff2eb,1.82);
  sun.position.set(-4,8,5);
  const rim = new T.DirectionalLight(0xb1d8ff,1.95);
  rim.position.set(3,5,-4);
  scene.add(sun,rim,new T.HemisphereLight(0xfff9f3,0xe4ced5,.87));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-4,right:4,top:5,bottom:-3,near:1,far:20});
  sun.shadow.normalBias=.018;
  sun.shadow.bias=-.00035;
  const blue=0x244adc, navy=0x1b2944, white=0xf5f7ff, ink=0x101523;
  const silver = new T.MeshStandardMaterial({color:0xb9ccdf,metalness:.72,roughness:.27});
  const materials = new Map(), ball = new T.SphereGeometry(1,24,16);
  function material(color){
    if(color.isMaterial)return color;
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.58}));
    return materials.get(color);
  }
  function put(parent,obj,x=0,y=0,z=0){
    parent.add(obj);obj.position.set(x,y,z);return obj;
  }
  const group=(parent,...pos)=>put(parent,new T.Group(),...pos);
  function mesh(parent,geo,color,...pos){
    const obj=put(parent,new T.Mesh(geo,material(color)),...pos);
    obj.castShadow=obj.receiveShadow=!obj.material.transparent;
    return obj;
  }
  function oval(parent,c,x,y,z,w,h,d){
    const m=mesh(parent,ball,c,x,y,z);
    m.scale.set(w,h,d);return m;
  }
  // A rounded solid with bevels along all twelve edges.
  const boxes=new Map();
  function block(parent,c,x,y,z,w,h,d,r=.035){
    r=Math.min(w/2-.001,h/2-.001,d/2-.001,r);
    const id=[w,h,d,r].join();
    if(!boxes.has(id))boxes.set(id,new T.RoundedBoxGeometry(w,h,d,w<.1?1:3,r));
    return mesh(parent,boxes.get(id),c,x,y,z);
  }
  function tube(parent,c,r,points,closed=false){
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)),closed);
    return mesh(parent,new T.TubeGeometry(path,Math.max(14,points.length*3),r,8,closed),c);
  }
  // Cross sections are [height, half-width, half-depth, forward offset].
  function sculpt(parent,c,rings){
    const verts=[],index=[],n=40;
    rings.forEach(([y,w,d,z=0],i)=>{
      for(let j=0;j<n;j++){
        const a=j*2*PI/n;
        verts.push(w*sin(a),y,d*cos(a)+z);
        const k=i*n+j,l=i*n+(j+1)%n;
        if(i)index.push(k-n,l-n,k,k,l-n,l);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setIndex(index);geo.computeVertexNormals();
    return mesh(parent,geo,c);
  }
  const up=V(0,1,0);
  function link(m,a,b){
    m.position.lerpVectors(a,b,.5);m.scale.y=a.distanceTo(b);
    m.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
  }
  function limb(parent,color,r,ratio=.86){
    const tip=r*ratio;
    return sculpt(parent,color,[[-.54,0,0],[-.52,tip*.78,tip*.78],[-.46,tip,tip],[.32,r,r],[.48,r*.91,r*.91],[.57,r*.58,r*.58],[.6,0,0]]);
  }
  const ao=document.createElement('canvas');ao.width=ao.height=128;
  const pen=ao.getContext('2d'),grad=pen.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(15,23,49,.52)');grad.addColorStop(.55,'rgba(15,23,49,.17)');grad.addColorStop(1,'rgba(15,23,49,0)');
  pen.fillStyle=grad;pen.fillRect(0,0,128,128);
  const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(ao),transparent:true,depthWrite:false});
  function shadow(parent,x,z,w,d,y=.009){
    const o=mesh(parent,new T.PlaneGeometry(w,d),shade,x,y,z);o.rotation.x=-PI/2;return o;
  }
  const world=group(scene);
  const base=group(world);
  function disc(parent,c,y,r,h){
    return mesh(parent,new T.CylinderGeometry(r,r,h,96),c,0,y,0);
  }
  disc(base,navy,-.128,2.49,.11);
  disc(base,blue,-.072,2.53,.065);
  disc(base,new T.MeshStandardMaterial({color:0xc0c9df,roughness:.96}),-.03,2.54,.06);
  base.scale.z=.78;
  shadow(base,0,0,5.41,5.26,-.21);
  // Swept, tapering locks follow the shape of the skull.
  function lock(parent,c,points,r){
    const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)));
    const g=new T.TubeGeometry(curve,22,r,12),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const t=Math.floor(i/13)/22,center=curve.getPointAt(t);
      const p=V(pos.getX(i),pos.getY(i),pos.getZ(i)).lerp(center,1-Math.pow(sin(t*PI),.62));
      pos.setXYZ(i,p.x,p.y,p.z);
    }
    g.computeVertexNormals();mesh(parent,g,c);
  }
  function portrait(parent,skin,hair,style){
    const head=group(parent),main=style===0,specs=group(head);
    sculpt(head,skin,[[-.595,0,0,.115],[-.573,.17,.19,.11],[-.51,.305,.315,.085],
      [-.406,.425,.409,.049],[-.265,.51,.458,.029],[-.12,.551,.48,.01],[.09,.555,.488],
      [.26,.539,.48],[.426,.47,.42],[.55,.32,.32],[.62,0,0]]);
    const eyes=group(head);
    for(const s of [-1,1]){
      oval(head,skin,.552*s,-.085,-.005,.098,.148,.09);
      oval(head,0xc77858,.578*s,-.08,.064,.044,.077,.02);
      const eye=group(eyes,s*.208,-.058,.46);eye.rotation.y=s*.32;
      oval(eye,0xfff6eb,0,0,0,.093,.064,.031);
      oval(eye,0x22191e,0,0,.019,.058,.064,.033);
      oval(eye,0xfffaff,-.016,.024,.048,.015,.015,.006);
      tube(eye,hair,.011,[[-.092,.008,.002],[-.045,.055,.02],[.028,.063,.02],[.096,.014,.003]]);
      tube(head,hair,.022,[[s*.095,.076,.487],[s*.185,.109,.468],[s*.27,.11,.428],[s*.347,.086,.386]]);
      if(main||style===4){
        const rim=group(specs,s*.224,-.065,.511);rim.rotation.y=s*.22;
        tube(rim,silver,.014,[[-.17,.085,.002],[-.118,.125,0],[.14,.125,0],[.19,.085,0],[.173,-.092,0],[.128,-.128,0],[-.11,-.128,0],[-.168,-.085,0]],true);
        tube(specs,silver,.012,[[s*.407,.001,.474],[s*.52,.024,.235],[s*.56,.015,-.025]]);
      }
    }
    if(main||style===4)tube(specs,silver,.014,[[-.067,-.022,.55],[0,-.005,.565],[.067,-.022,.55]]);
    oval(head,skin,0,-.178,.48,.072,.084,.067);
    tube(head,0x8f443a,.013,[[-.125,-.323,.448],[-.055,-.345,.46],[.047,-.346,.46],[.13,-.309,.45]]);
    const crown=sculpt(head,hair,[[.003,0,0,-.09],[.053,.502,.386,-.094],[.208,.571,.485,-.053],
      [.307,.583,.522,-.028],[.459,.569,.484,-.028],[.59,.462,.419,-.035],[.691,.316,.305,-.047],[.727,.16,.174,-.05],[.744,0,0,-.06]]);
    crown.rotation.z=-.038;
    oval(head,hair,0,.074,-.20,.553,.506,.395);
    for(const s of [-1,1])oval(head,hair,s*.514,.189,.033,.072,.266,.245).rotation.z=-s*.14;
    const flip=style===2||style===4?-1:1;
    const locks=group(head);locks.scale.x=flip;
    for(let i=0;i<4;i++){
      const d=i*.062;
      lock(locks,hair,[[-.236,.31,.384-d],[.014,.473+d*.78,.405-d],[.243,.431+d*.91,.38-d],[.421,.308+d*.6,.32-d],[.528,.037,.174-d]],.126);
    }
    lock(locks,hair,[[-.175,.34,.391],[-.331,.413,.311],[-.468,.341,.248],[-.553,.041,.117]],.108);
    lock(locks,hair,[[-.199,.38,.368],[-.014,.431,.439],[.115,.349,.466],[.237,.186,.453]],.071);
    if(style===1||style===3){
      oval(head,hair,0,-.15,-.32,.638,.78,.366);
      if(style===3)oval(head,hair,.04,.637,-.27,.282,.281,.26);
      for(const s of [-1,1]){
        oval(head,hair,s*.53,-.178,-.061,.105,.47,.275);
        oval(head,0xf8bd51,s*.548,-.22,.119,.038,.045,.035);
      }
    }
    return {head,eyes,specs};
  }
  const torsoRings=[[-.12,0,0],[-.105,.37,.24],[-.04,.418,.27],[.12,.412,.258],[.44,.398,.249],[.73,.452,.266],[.85,.446,.242],[.95,.355,.2],[.984,.205,.173],[.98,0,0]];
  function person(parent,style,skin,hair,top,pants){
    const main=style===0,root=group(parent),body=group(root),arms=[],legs=[];
    const fabric=new T.MeshStandardMaterial({color:top,roughness:.73});
    // The main actor's sleeves, trousers and collar change to a Thai student uniform.
    const sleeve=main?new T.MeshStandardMaterial({color:top,roughness:.73}):fabric;
    const trousers=main?new T.MeshStandardMaterial({color:pants,roughness:.58}):pants;
    const skinColor=new T.Color(skin),shirt=new T.Color(0xf6f8fc),slacks=new T.Color(0x16181f);
    sculpt(body,fabric,torsoRings);
    oval(body,skin,0,1.015,0,.173,.25,.157);
    const {head,eyes,specs}=portrait(body,skin,hair,style);
    head.position.set(0,1.63,.035);
    const jacket=group(body);
    sculpt(jacket,white,[[.13,.001,.001,.273],[.53,.096,.039,.248],[.86,.201,.072,.194],[.971,.179,.078,.137],[.99,0,0,.153]]);
    const trim=mesh(body,new T.TorusGeometry(.203,.03,10,36),main?new T.MeshStandardMaterial({color:0x1a3398,roughness:.58}):white,0,.971,0);
    trim.rotation.x=PI/2;trim.scale.y=.85;
    for(const s of [-1,1]){
      const lapel=block(jacket,0x2a3c57,s*.167,.614,.243,.142,.749,.053,.014);
      lapel.rotation.z=-s*.365;
      const collar=block(jacket,white,s*.138,.904,.238,.14,.185,.056,.018);
      collar.rotation.z=s*.55;
      const upper=limb(body,fabric,.153),elbow=oval(body,sleeve,0,0,0,.134,.133,.134);
      const lower=limb(body,sleeve,.136,.79);
      const hand=group(body);
      oval(hand,skin,0,0,.067,.119,.092,.145);
      oval(hand,skin,-s*.09,.03,.085,.055,.054,.08);
      if(main){
        for(let i=-1;i<=1;i++)oval(hand,skin,i*.057,-.018,.173,.043,.062,.07);
      }
      const thigh=limb(root,trousers,.196,.86),calf=limb(root,trousers,.165,.81);
      const knee=oval(root,trousers,0,0,0,.167,.17,.168);
      const shoe=group(root);
      block(shoe,main?0xeef2ff:ink,0,.043,.065,.339,.085,.569,.04);
      block(shoe,main?navy:white,0,.13,.06,.328,.176,.541,.08);
      block(shoe,trousers,0,.2,-.04,.286,.145,.294,.05);
      const contact=shadow(root,0,0,.77,.95);
      legs.push({s,thigh,calf,knee,shoe,contact});
      arms.push({s,upper,elbow,lower,hand});
    }
    // Student kit: collared shirt, button placket, pocket emblem and a cross-body school bag.
    const kit=group(body);
    const shirtMat=new T.MeshStandardMaterial({color:0xf6f8fc,roughness:.7});
    for(const s of [-1,1]){
      const flap=group(kit,s*.1,.895,.235);
      flap.rotation.set(-.32,s*.18,s*.62);
      block(flap,shirtMat,0,0,0,.2,.12,.03,.012);
      block(flap,0xd9dfea,0,-.058,-.004,.2,.012,.03,.005);
    }
    block(kit,0xe1e6ef,0,.6,.262,.035,.66,.012,.006);
    for(let i=0;i<4;i++)oval(kit,0xffffff,0,.86-i*.16,.27,.017,.017,.008);
    const crest=group(kit,.205,.66,.236);
    crest.rotation.y=.28;
    block(crest,0xe9edf5,0,0,0,.16,.17,.012,.006);
    block(crest,blue,0,.035,.008,.07,.07,.008,.02);
    block(crest,0x2d3f8f,0,-.045,.008,.11,.018,.006,.004);
    // Classic Thai school satchel: black leather box, front flap, twin buckles, emblem and top handle.
    const leather=0x1b1d24,flapColor=0x23262f,gold=0xd2a94e;
    tube(kit,leather,.028,[[.36,.9,-.05],[.3,.93,.13],[.1,.72,.29],[-.12,.42,.34],[-.21,.22,.37]]);
    tube(kit,leather,.028,[[.36,.9,-.05],[.3,.82,-.24],[0,.5,-.3],[-.4,.24,-.16],[-.55,.2,.24]]);
    const bag=group(kit,-.29,-.02,.34);
    bag.rotation.y=-.22;
    bag.scale.setScalar(1.3);
    block(bag,leather,0,0,0,.46,.34,.13,.035);
    block(bag,flapColor,0,.045,.07,.47,.26,.022,.03);
    for(const s of [-1,1]){
      block(bag,leather,s*.13,.02,.085,.04,.22,.012,.006);
      block(bag,gold,s*.13,-.07,.094,.055,.04,.01,.006);
    }
    oval(bag,gold,0,.08,.086,.045,.045,.008);
    oval(bag,0x1f3a78,0,.08,.092,.03,.03,.006);
    const handle=mesh(bag,new T.TorusGeometry(.075,.016,8,20,PI),leather,0,.17,0);
    kit.visible=false;
    const watch=group(body);
    disc(watch,ink,0,.127,.079);
    oval(watch,silver,0,0,.117,.076,.076,.019);
    oval(watch,navy,0,0,.133,.06,.06,.012);
    const badge=group(body);
    tube(badge,white,.014,[[-.219,.942,.112],[-.14,.724,.26],[0,.36,.275],[.14,.724,.26],[.219,.942,.112]]);
    block(badge,white,0,.313,.286,.186,.24,.025,.01);
    block(badge,blue,0,.338,.305,.137,.09,.015);
    block(badge,navy,0,.253,.305,.096,.018,.012);
    const tablet=group(body,0,.292,.501);
    block(tablet,0x53627e,0,0,0,.789,.531,.065,.03);
    block(tablet,navy,0,0,.023,.766,.513,.042,.02);
    oval(tablet,silver,0,0,.05,.055,.055,.005);
    oval(tablet,ink,.314,.198,.05,.029,.029,.009);
    tablet.rotation.x=-.24;
    function pose(rise,exec,t,look=0,student=0,nod=0){
      const sitting=1-rise,lead=rise-exec;
      const typing=sitting*sin(t*11);
      const lift=main ? .009*sin(t*2) : 0;
      body.position.y=.912+.648*rise+lift;
      body.rotation.x=.068*sitting;
      head.rotation.set(.167*sitting+.018*sin(t*1.7)+nod,-.31*sitting+.115*lead+look,.018*cos(t*1.9));
      eyes.scale.y=1-.93*Math.pow(Math.max(0,cos(t*1.52+1.9+style)),220);
      fabric.color.set(top);
      if(main){
        fabric.color.lerp(material(0x375987).color,rise).lerp(material(0x152036).color,exec).lerp(shirt,student);
        sleeve.color.copy(fabric.color).lerp(skinColor,student);
        trousers.color.set(pants).lerp(slacks,student);
        trim.material.color.set(0x1a3398).lerp(shirt,student);
        kit.visible=student>.5;
        specs.visible=student<.5;
      }
      trim.visible=exec<.48;
      jacket.visible=exec>.04;
      jacket.scale.x=Math.max(.001,exec);
      badge.visible=main&&lead>.22&&exec<.2&&student<.5;
      badge.scale.setScalar(Math.min(1,lead*1.8));
      tablet.visible=exec>.26;
      tablet.scale.setScalar(step(exec,.26,.98));
      watch.visible=main&&rise>.65&&student<.5;
      for(const {s,thigh,calf,knee,shoe,contact} of legs){
        const hip=V(s*.212,body.position.y-.014,0);
        const ankle=V(s*.275,.171,.641*sitting);
        // The knees travel forward as the hips descend onto the chair.
        const mid=ankle.clone().lerp(hip,.5),axis=hip.clone().sub(ankle).normalize();
        const bend=Math.sqrt(Math.max(.0001,.692**2-(hip.distanceTo(ankle)/2)**2));
        mid.addScaledVector(V(0,-axis.z,axis.y),bend);
        knee.position.copy(mid); link(thigh,mid,hip);link(calf,ankle,mid);
        shoe.position.set(ankle.x,0,ankle.z);shoe.rotation.y=s*.11;
        contact.position.set(ankle.x,.01,ankle.z+.05);
      }
      for(const {s,upper,elbow,lower,hand} of arms){
        const pitch=main&&s===1?lead*(1-student):0;
        const shoulder=V(s*.417,.802,0);
        const carry=main&&s===-1?.15*student:0;
        const wrist=V(s*(.529+carry-.29*sitting-.146*exec+.45*pitch),
          -.134+.592*sitting+.033*s*typing+.431*exec+.823*pitch+.05*pitch*sin(t*2.35),
          .132+.524*sitting+.378*exec+.187*pitch);
        const joint=V(s*(.547+.5*carry+.117*pitch),.329+.078*pitch,.025+.192*sitting-.087*exec);
        elbow.position.copy(joint);link(upper,joint,shoulder);link(lower,wrist,joint);
        hand.position.copy(wrist);
        hand.rotation.set(1.18*(1-sitting-exec-pitch)-.085*typing,s*(.82*pitch-.54*exec),-.15*s);
        if(s===1){
          watch.position.copy(wrist).lerp(joint,.27);
          watch.quaternion.copy(lower.quaternion);
        }
      }
    }
    pose(1,0,0);
    return {root,pose,head,eyes};
  }
  const actor=person(world,0,0xe8a980,0x121521,blue,0x273148);
  const office=group(world),desk=group(office),chair=group(office,.62,0,-.418);
  block(chair,navy,0,.752,-.069,1.08,.19,.9,.091);
  block(chair,navy,0,1.318,-.454,1.069,1.142,.194,.09).rotation.x=-.09;
  disc(chair,silver,.389,.083,.589);
  for(let i=0;i<5;i++){
    const leg=group(chair);leg.rotation.y=2*PI*i/5;
    block(leg,navy,0,.128,.3,.082,.078,.609);
    oval(leg,ink,0,.071,.557,.075,.071,.059);
  }
  shadow(chair,0,0,1.86,1.76);
  block(desk,0xd2a376,-.075,1.16,.633,3.53,.147,1.36,.063);
  block(desk,0xf3cd9b,-.075,1.217,.633,3.556,.088,1.371,.04);
  for(const s of [-1,1]){
    const x=s*1.574-.075;
    block(desk,navy,x,.56,.593,.113,1.12,.279);
    block(desk,navy,x,.054,.621,.184,.102,1.089);
    block(desk,navy,x,1.068,.621,.158,.091,1.044);
    shadow(desk,x,.61,.554,1.85);
  }
  const keys=group(desk,.584,1.27,.543);
  block(keys,0xb5c1d4,0,.026,0,1.074,.057,.394);
  for(let j=0;j<4;j++)for(let i=0;i<12;i++){
    if(j===3&&i>2&&i<9)continue;
    block(keys,i===11?blue:white,(i-5.5)*.085,.07,(j-1.5)*.085,.073,.037,.072,.007);
  }
  block(keys,white,0,.07,.127,.485,.037,.072,.009);
  const cup=group(desk,1.421,1.26,.906);
  disc(cup,white,.164,.128,.328);
  disc(cup,0x462316,.329,.111,.005);
  mesh(cup,new T.TorusGeometry(.084,.024,10,22),white,.14,.176,0);
  shadow(cup,0,0,.48,.492);
  shadow(desk,-.96,.61,1.999,1.99,1.266);
  const monitor=group(desk,-.893,1.265,.655);
  monitor.rotation.y=.947;
  monitor.scale.setScalar(3.01);
  block(monitor,0xadb9cf,0,.031,-.076,.365,.062,.298,.013);
  block(monitor,navy,0,.006,-.076,.35,.012,.295,.005);
  const screen=document.createElement('canvas');screen.width=512;screen.height=384;
  const ctx=screen.getContext('2d'),texture=new T.CanvasTexture(screen);
  texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;
  let lastCode=-1;
  function type(t){
    const n=Math.floor(t*4)%16;
    if(n===lastCode)return;
    lastCode=n;
    ctx.fillStyle='#101e41';ctx.fillRect(0,0,512,384);
    ctx.fillStyle='#d3efff';ctx.font='bold 73px monospace';ctx.fillText('</>',50,96);
    for(let i=0;i<Math.min(9,n+3);i++){
      ctx.fillStyle=['#85ceff','#e4ecfe','#93ffe5'][i%3];
      ctx.fillRect(52+i%3*32,136+i*25,85+i%4*32,12);
      ctx.fillStyle=['#9baaff','#ff9279'][i%2];ctx.fillRect(159+i%3*32+i%4*32,136+i*25,104-i%3*19,12);
    }
    texture.needsUpdate=true;
  }
  type(2);
  // Keep the original CRT casing. The separate keyboard follows the actor's hands.
  function terminal(model){
    model.traverse(m=>{
      if(!m.isMesh)return;
      const mat=m.material,pos=m.geometry.attributes.position;
      if(mat.name==='Screen_Green'){
        const uv=[];
        for(let i=0;i<pos.count;i++)uv.push(.5+pos.getX(i)/.286,(.333-pos.getY(i))/.216);
        m.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        m.material=new T.MeshBasicMaterial({map:texture});
      }else{
        const idx=m.geometry.index?.array || Array.from({length:pos.count},(_,i)=>i);
        const keep=[];
        for(let i=0;i<idx.length;i+=3){
          if(Math.max(pos.getZ(idx[i]),pos.getZ(idx[i+1]),pos.getZ(idx[i+2]))<.115 && Math.max(pos.getY(idx[i]),pos.getY(idx[i+1]),pos.getY(idx[i+2]))>.047)keep.push(idx[i],idx[i+1],idx[i+2]);
        }
        m.geometry.setIndex(keep);
        if(mat.name==='Case_Grey')mat.color.setHex(0xe4e6ed);
        if(mat.name==='Case_Dark')mat.color.setHex(0xa3afc7);
      }
      m.castShadow=m.receiveShadow=true;
    });
    monitor.add(model);
  }
  function simpleTerminal(){
    block(monitor,white,0,.18,-.076,.408,.36,.32,.029);
    mesh(monitor,new T.PlaneGeometry(.346,.251),new T.MeshBasicMaterial({map:texture}),0,.203,.085);
  }
  window.portfolioModel=(_,data)=>{
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    new T.GLTFLoader().parse(bytes.buffer,'',g=>{terminal(g.scene);wake()},()=>{simpleTerminal();wake()});
  };
  const script=document.createElement('script');
  script.src='portfolio/green-screen-terminal.js';
  script.onerror=()=>{simpleTerminal();wake()};
  document.head.appendChild(script);
  const team=group(world),staff=[];
  const members=[
    [-1.732,.165,.714,1,0xeab491,0x352332,0xe57a49,0x263555],
    [1.708,.124,.76,2,0xb67554,0x191927,0x96bfff,0x182745],
    [-.965,-.744,.822,4,0xe1a47a,0x422c2b,0xe8edff,0x364373],
    [.947,-.796,.81,3,0xf5ba90,0x291f27,0x316aaa,0x2c3043]
  ];
  for(const [x,z,scale,style,skin,hair,top,pants] of members){
    const mate=person(team,style,skin,hair,top,pants);
    mate.root.rotation.y=-Math.sign(x)*.428;
    mate.root.scale.setScalar(scale);
    staff.push({...mate,x,z});
  }
  // A cutaway of the boardroom. The two walls meet behind the executive.
  const enterprise=group(world),roomShell=group(enterprise),furniture=group(enterprise);
  const walnut=0x965e40,oak=0xc38c60,frameColor=0x28364a;
  const wall=group(roomShell,-1.447,0,-1.143);
  wall.rotation.y=.425;
  block(wall,walnut,0,1.689,0,2.044,3.378,.128);
  for(let i=0;i<17;i++){
    block(wall,i%3===1?0xb57b53:oak,(i-8)*.119,1.69,.064,.092,3.354,.055,.013);
  }
  block(wall,frameColor,0,.076,.093,2.05,.15,.108);
  block(wall,frameColor,0,3.38,.014,2.083,.079,.19);
  const panel=group(wall,0,2.554,.154);
  block(panel,0x172a4c,0,0,0,1.918,.647,.098,.034);
  function graphic(parent,w,h,x,y,z,width,height,paint,transparent=false){
    const sheet=document.createElement('canvas');
    sheet.width=width;sheet.height=height;
    paint(sheet.getContext('2d'));
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;
    const face=mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent}),x,y,z);
    face.castShadow=face.receiveShadow=false;
    return face;
  }
  graphic(panel,1.84,.562,0,0,.052,920,281,c=>{
    c.font='bold 188px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#ffffff';c.fillText('EOSLabs',460,150);
  },true);

  const windows=group(roomShell,.915,0,-1.124);
  windows.rotation.y=-.313;
  block(windows,0x98b9d0,0,1.69,-.041,3.01,3.32,.065,.012).castShadow=false;
  // Distant high-rises and reflections stay behind the mullions when the stage rotates.
  graphic(windows,3.01,3.32,0,1.69,0,900,990,c=>{
    const sky=c.createLinearGradient(0,0,0,990);
    sky.addColorStop(0,'#86bde6');sky.addColorStop(.49,'#eff6f8');sky.addColorStop(.77,'#ffd8ab');sky.addColorStop(1,'#a8bed3');
    c.fillStyle=sky;c.fillRect(0,0,900,990);
    function tower(x,top,w,color,side,lit){
      c.fillStyle=color;c.fillRect(x,top,w,990-top);
      c.fillStyle=side;c.fillRect(x+w*.7,top,w*.3,990-top);
      c.fillStyle=lit;
      for(let row=top+12;row<990;row+=21)c.fillRect(x+5,row,w*.7-10,6);
    }
    for(let i=0;i<20;i++)tower(i*47,546+82*cos(i*7)+53*sin(i*2),61,'#c1d3df','#adbfce','#d4e2ed');
    tower(18,360,163,'#94b8ce','#7698b4','#c4dcea');
    tower(294,504,158,'#90aeca','#7899b5','#c0d5e4');
    tower(441,409,83,'#7e9eb8','#7095b0','#aecadd');
    tower(551,286,99,'#98bbc9','#6c8fa8','#dce9e8');
    tower(523,341,148,'#82a7bc','#607f9b','#b8d3e1');
    tower(746,460,141,'#acc5d6','#7294ad','#c8dde8');
    for(let i=0;i<9;i++)tower(i*119,676+62*cos(i*3),139,'#6384a2','#567797','#9fbacd');
    c.fillStyle='rgba(255,255,255,.15)';
    for(const x of [155,572,650]){
      c.beginPath();c.moveTo(x,0);c.lineTo(x+68,0);c.lineTo(x-302,990);c.lineTo(x-370,990);c.fill();
    }
  });
  for(let i=0;i<4;i++)block(windows,frameColor,-1.5+i,1.7,.028,.062,3.37,.093,.01);
  for(const y of [.08,3.38])block(windows,frameColor,0,y,0,3.091,.086,.167,.018);
  block(windows,frameColor,0,.846,.027,3.024,.041,.063,.009);

  // Walnut conference table, upholstered chairs and meeting notes.
  const meeting=group(furniture,.61,0,-.266);
  const table=group(meeting,0,1.064,0);
  block(table,walnut,0,-.045,0,2.878,.124,1.01,.056);
  block(table,0xd9a575,0,.012,0,2.89,.063,1.021,.03);
  for(const s of [-1,1]){
    block(meeting,frameColor,s*.968,.49,0,.149,.974,.744,.035);
    block(meeting,frameColor,s*.968,.056,0,.469,.102,.81,.04);
  }
  function boardChair(x,z,angle){
    const seat=group(furniture,x,0,z);seat.rotation.y=angle;
    shadow(seat,0,0,1.13,1.12);
    disc(seat,silver,.283,.054,.476);
    for(let i=0;i<3;i++)block(seat,ink,0,.062,0,.698,.076,.067,.025).rotation.y=i*PI/3;
    block(seat,navy,0,.548,0,.731,.156,.668,.073);
    block(seat,navy,0,1.061,-.263,.722,1.089,.164,.078).rotation.x=-.1;
    for(let i=0;i<3;i++)block(seat,0x35465e,0,1.456-i*.225,-.202+i*.022,.599,.196,.074,.034).rotation.x=-.1;
    for(const s of [-1,1])block(seat,frameColor,s*.338,.769,.013,.068,.284,.336,.032);
  }
  boardChair(1.363,-.857,-.29);
  boardChair(.492,-.989,.07);
  boardChair(1.484,.684,-2.444);
  const laptop=group(table,.511,.062,.007);laptop.rotation.y=-.34;
  block(laptop,silver,0,0,0,.687,.037,.442,.018);
  block(laptop,0x667892,0,.224,.169,.691,.449,.034,.016).rotation.x=.19;
  oval(laptop,white,0,.224,.192,.044,.044,.009);
  const notes=group(table,1.087,.062,.018);notes.rotation.y=.155;
  block(notes,white,0,0,0,.272,.034,.389,.016);
  block(notes,navy,0,.029,0,.276,.025,.394,.01);
  block(notes,silver,.053,.056,0,.023,.018,.284,.007);

  const planter=group(furniture,-1.658,0,.219);
  shadow(planter,0,0,1.36,1.15);
  mesh(planter,new T.CylinderGeometry(.343,.27,.643,40),0xf2eee1,0,.336,0);
  disc(planter,0x66432e,.663,.311,.021);
  mesh(planter,new T.TorusGeometry(.329,.022,8,40),white,0,.657,0).rotation.x=PI/2;
  const foliage=group(planter,0,.661,0);
  for(let i=0;i<10;i++){
    const a=i*2.399,h=.398+.075*i,r=.42-.031*i;
    const stem=group(foliage);stem.rotation.y=a;
    tube(stem,0x286349,.014,[[0,0,0],[r*.47,h*.6,0],[r,h,0]]);
    const leaf=oval(stem,[0x287b59,0x4f9869,0x235d47][i%3],r+.088,h+.108,0,.118,.26,.048);
    leaf.rotation.z=-.96+i*.065;
  }
  const motionOff=()=>document.documentElement.classList.contains('motion-off');
  let off=motionOff(),progress=Number(stage.dataset.progress)||0,target=progress;
  let dx=0,dy=0,x=0,y=0,drag=null,turn=0,time=0,last=0;
  let compact=false;
  function layout(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    compact=h<430;
    const size=Math.max(5.76,(compact?6.32:6.03)*w/h);
    camera.left=-size/2;camera.right=size/2;
    camera.top=size*h/w/2;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));
    renderer.setSize(w,h,false);
    wake();
  }
  function compose(p,t){
    // Progress 0 is the student, 1 to 3 are the original three scenes.
    const student=1-step(p,.15,.85);
    p=Math.max(0,p-1);
    const rise=Math.max(student,step(p,.126,.838)),exec=step(p,1.16,1.87),seated=1-rise;
    const leave=Math.max(student,step(p,.008,.597));
    desk.position.set(-5.7*leave,0,.627*step(p,0,.201));
    chair.position.x=.62+3.77*Math.max(student,step(p,.234,.815));
    office.visible=p<.83&&student<.99;
    if(leave<.96)type(t+2);
    actor.root.position.set(.62*seated+.121*exec,0,-.398*seated+.363*rise+.476*exec);
    actor.root.rotation.y=-.235*seated+.083*(rise-exec)-.14*exec;
    // As a student the head follows the pointer more closely.
    actor.pose(rise,exec,t,x*(.27+.75*student),student,y*.45*student);
    team.visible=p>.38&&p<1.685;
    if(team.visible)staff.forEach(({root,head,eyes,x:pos,z},i)=>{
      const delay=i*.047,enter=step(p,.386+delay,.827+delay),exit=step(p,1.015+delay,1.54+delay);
      root.position.set(pos+Math.sign(pos)*3.7*(1-enter+exit),-.116*(1-enter+exit),z);
      head.rotation.y=-Math.sign(pos)*.212+.061*sin(t*.936+i);
      head.rotation.x=.038*sin(t*1.633+i);
      eyes.scale.y=1-.92*Math.pow(Math.max(0,cos(t*1.66+i*2+1.3)),190);
    });
    enterprise.visible=p>1.42;
    if(enterprise.visible){
      const expansion=step(p,1.42,1.91),arrival=step(p,1.54,1.96);
      roomShell.scale.setScalar(Math.max(.001,expansion));
      roomShell.position.z=-1.34*(1-expansion);
      furniture.scale.setScalar(Math.max(.001,arrival));
      furniture.position.z=-.717*(1-arrival);
      foliage.rotation.z=.022*sin(t*1.3);
    }
    const viewHeight=1.72+.215*rise;
    const pitch=.255-.114*rise+y*.105;
    const aim=viewHeight-camera.top*(compact ? .161 : .096);
    camera.position.set(0,aim+12*sin(pitch),12*cos(pitch));
    camera.lookAt(0,aim,0);
    // Limit automatic parallax in the boardroom so the company sign stays legible.
    world.rotation.y=turn+(x*.46*(1-.6*student)+.036*sin(t*.691)+.108*sin(p*PI*2))*(1-.69*exec);
    const scale=1+.075*seated-.021*exec;
    world.scale.setScalar(scale);
  }
  function wake(){
    if(visible&&!lost&&!document.hidden&&!frame)frame=requestAnimationFrame(draw);
  }
  function draw(ms){
    frame=0;
    if(!visible||lost||document.hidden)return;
    const dt=Math.min(.06,(ms-last)/1000);last=ms;
    if(!off)time+=dt;
    const alpha=1-Math.exp(-dt*9);
    x=mix(x,dx,alpha);y=mix(y,dy,alpha);
    if(!drag)turn*=Math.exp(-dt*3);
    progress=off?Math.round(target):mix(progress,target,alpha);
    if(Math.abs(progress-target)<.001)progress=target;
    compose(progress,off?0:time);
    renderer.render(scene,camera);
    stage.classList.add('ready');
    if(!off)wake();
  }
  stage.addEventListener('modelchange',()=>{
    target=Number(stage.dataset.progress);
    if(!visible)progress=target;
    wake();
  });
  addEventListener('motionchange',()=>{
    off=motionOff();
    if(off){x=y=dx=dy=turn=0;drag=null}
    wake();
  });
  addEventListener('pointermove',e=>{
    if(!visible||off||e.pointerType==='touch')return;
    dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5;
  },{passive:true});
  canvas.onpointerdown=e=>{
    if(off)return;
    drag={x:e.clientX,turn};canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{if(drag)turn=drag.turn+(e.clientX-drag.x)*.009};
  canvas.onlostpointercapture=canvas.onpointerup=()=>{drag=null};
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()}).observe(stage);
  document.addEventListener('visibilitychange',wake);
  layout();
})();
