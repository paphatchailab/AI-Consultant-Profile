(() => {
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  const mobile = matchMedia('(max-width:760px)');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const motion = $('.motion');
  function setMotion(off) {
    root.classList.toggle('motion-off',off);
    motion.title = off ? 'เปิดการเคลื่อนไหว' : 'หยุดการเคลื่อนไหว';
    motion.setAttribute('aria-label',motion.title);
    window.dispatchEvent(new Event('motionchange'));
  }
  setMotion(reduce.matches);
  reduce.addEventListener('change',()=>setMotion(reduce.matches));
  motion.onclick = () => setMotion(!root.classList.contains('motion-off'));

  const menu = $('.menu');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded',String(open));
    $('#nav').classList.toggle('open',open);
  }
  menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded')!=='true');
  document.addEventListener('click',e=>{if(!menu.contains(e.target))toggleMenu(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)});
  const observer = new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('seen');observer.unobserve(entry.target)}
  }),{threshold:.04});
  all('.reveal').forEach(el=>observer.observe(el));
  root.classList.add('js');

  const links = all('nav a');
  const chapters = all('.chapter');
  const names = ['FREELANCE','PROGRAMMER','AI EXPERT','EXECUTIVE'];
  const stills = ['scene-student','scene-0','scene-1','scene-2'];
  const labels = ['ปพัฒน์ชัยในชุดนักเรียนยืนสะพายกระเป๋านักเรียน','ปพัฒน์ชัยนั่งเขียนโปรแกรมที่โต๊ะคอมพิวเตอร์','ปพัฒน์ชัยยืนนำทีมพัฒนา AI','ปพัฒน์ชัยในชุดสูทยืนถือแท็บเล็ตในห้องประชุมของ EOSLabs มีวิวอาคารสำนักงานด้านหลัง'];
  const theater = $('.theater');
  let manualAt=null, pending=false, autoTimer=null;
  // Before the Freelance chapter is reached, the model cycles through every stage on its own.
  function autoplay(on){
    on=on&&!root.classList.contains('motion-off');
    if(on===!!autoTimer)return;
    if(on){
      if(theater.dataset.index===undefined)select(0);
      autoTimer=setInterval(()=>select((+theater.dataset.index+1)%names.length),5000);
    }else{clearInterval(autoTimer);autoTimer=null}
  }
  function select(progress){
    const index=Math.round(progress);
    if(+theater.dataset.index!==index){
      theater.dataset.index=index;
      $('.fallback img').src='portfolio/'+stills[index]+'.png';
      $('.scene-controls .mono').textContent=names[index];
      $('#scene').setAttribute('aria-label',labels[index]);
    }
    const value=progress.toFixed(4);
    if(theater.dataset.progress===value)return;
    theater.dataset.progress=value;
    theater.dispatchEvent(new Event('modelchange'));
  }
  function browse(direction){
    manualAt=scrollY;
    if(autoTimer){autoplay(false);autoplay(true)}
    select((Number(theater.dataset.index)+direction+names.length)%names.length);
  }
  $('.next').onclick=()=>browse(1);
  $('.prev').onclick=()=>browse(-1);
  mobile.addEventListener('change',()=>{manualAt=null;requestUpdate()});
  function update(){
    pending=false;
    const height=innerHeight;
    const mark=height*.5;
    const progress=scrollY/Math.max(1,root.scrollHeight-height);
    root.style.setProperty('--progress',Math.min(1,progress));
    links.forEach(a=>{
      const rect=$(a.hash).getBoundingClientRect();
      a.classList.toggle('active',rect.top<=mark&&rect.bottom>mark);
    });
    if(manualAt!==null&&Math.abs(scrollY-manualAt)<36)return;
    manualAt=null;
    const stacked=mobile.matches&&!matchMedia('(max-height:530px) and (min-width:560px)').matches;
    const top=stacked?theater.parentElement.offsetHeight+100:height*.195;
    const duration=Math.max(140,height*.94-top);
    const transition=chapter=>Math.min(1,Math.max(0,(height*.94-chapter.getBoundingClientRect().top)/duration));
    const intro=transition(chapters[0])<.5;
    autoplay(intro);
    if(intro&&autoTimer)return;
    select(transition(chapters[1])+transition(chapters[2])+transition(chapters[3]));
  }
  document.fonts.ready.then(requestUpdate);
  function requestUpdate(){if(!pending){pending=true;requestAnimationFrame(update)}}
  addEventListener('scroll',requestUpdate,{passive:true});
  addEventListener('resize',requestUpdate);
  addEventListener('motionchange',()=>{autoplay(false);requestUpdate()});
  update();

  const credits=$('#credits'), viewer=$('#viewer');
  $('#creditLink').onclick=e=>{e.preventDefault();credits.showModal()};
  for(const dialog of [credits,viewer])dialog.addEventListener('click',e=>{
    const rect=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom))dialog.close();
  });
  const photo=$('#viewer img'), video=$('#viewer video'),controls=$('.gallery-controls');
  let album=[], position=0;
  function display(i){
    position=(i+album.length)%album.length;
    const item=album[position];
    photo.src=item.dataset.photo;
    photo.alt=item.querySelector('img')?.alt || item.textContent.trim();
    $('.gallery-controls span').textContent=(position+1)+' จาก '+album.length;
  }
  all('[data-photo]').forEach(button=>button.onclick=()=>{
    const collection=button.closest('[data-album]');
    album=collection?[...collection.querySelectorAll('[data-photo]')]:[button];
    controls.hidden=album.length<2;
    video.hidden=true;photo.hidden=false;
    display(album.indexOf(button));viewer.showModal();
  });
  controls.firstElementChild.onclick=()=>display(position-1);
  controls.lastElementChild.onclick=()=>display(position+1);
  viewer.onkeydown=e=>{
    if(!controls.hidden && ['ArrowLeft','ArrowRight'].includes(e.key))display(position+(e.key==='ArrowLeft'?-1:1));
  };
  $('#play').onclick=()=>{
    controls.hidden=photo.hidden=true; video.hidden=false;
    viewer.showModal();video.play().catch(()=>{});
  };
  viewer.onclose=()=>{if(!viewer.open)video.pause()};

  all('.preview').forEach(box=>{
    box.onpointermove=e=>{
      if(e.pointerType!=='mouse'||root.classList.contains('motion-off'))return;
      const rect=box.getBoundingClientRect();
      const x=(e.clientX-rect.left)/rect.width-.5, y=(e.clientY-rect.top)/rect.height-.5;
      box.style.transform='perspective(900px) rotateX('+(-9*y)+'deg) rotateY('+(10*x)+'deg)';
    };
    box.onpointerleave=()=>box.style.transform='';
  });
})();
