/* Lightbox: opens images and videos in a window on the same page.
   - Click outside, press Esc or use the × button to close.
   - Zoom: mouse wheel, pinch on touch screens, or the +/- keys; drag to move around.
     Images also zoom on click. Videos keep click for their own play/pause controls,
     so a click on a zoomed video zooms back out.
   - Picked up automatically:
       <a href="image.webp"><img></a>        links to an image file
       <figure class="p-figure"><video>      looping clips (click the clip)
       .p-cover.p-video                      cover video / YouTube embed (gets an "Enlarge" button)
   The background video on the homepage is not affected. */
(function(){
  "use strict";
  var IMG=/\.(webp|png|jpe?g|gif|avif)$/i;
  var MAX=6, STEP=2.5;
  var box,stage,media,cap,closeBtn,lastFocus,source;
  var scale=1,tx=0,ty=0,ptrs={},drag=null,pinch=null,moved=false;
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function build(){
    box=document.createElement('div');
    box.className='lb';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Media viewer');box.hidden=true;
    box.innerHTML='<button class="lb-close" type="button" aria-label="Close">×</button>'+
      '<div class="lb-stage"></div><p class="lb-cap"></p><p class="lb-hint"></p>';
    document.body.appendChild(box);
    stage=box.querySelector('.lb-stage');cap=box.querySelector('.lb-cap');closeBtn=box.querySelector('.lb-close');
    closeBtn.addEventListener('click',close);
    box.addEventListener('click',function(e){ if(e.target===box||e.target===stage) close(); });
    stage.addEventListener('wheel',function(e){
      if(!zoomable()) return;
      e.preventDefault();
      zoomAt(scale*Math.exp(-e.deltaY*0.0015),e.clientX,e.clientY);
    },{passive:false});
    window.addEventListener('pointermove',move);
    window.addEventListener('pointerup',up);
    window.addEventListener('pointercancel',up);
    document.addEventListener('keydown',function(e){
      if(box.hidden) return;
      if(e.key==='Escape') close();
      else if(e.key==='Tab'){e.preventDefault();closeBtn.focus();}
      else if(zoomable()&&(e.key==='+'||e.key==='=')) zoomAt(scale*1.4);
      else if(zoomable()&&e.key==='-') zoomAt(scale/1.4);
    });
  }

  function zoomable(){return media&&media.tagName!=='IFRAME';}
  function apply(){
    media.style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+')';
    box.classList.toggle('zoomed',scale>1);
    /* native video controls would be scaled up too, so hide them while zoomed */
    if(media.tagName==='VIDEO') media.controls=scale===1;
  }
  function reset(){scale=1;tx=0;ty=0;if(media) apply();}
  /* zoom towards a screen point, keeping that point under the cursor */
  function zoomAt(next,cx,cy){
    next=Math.min(MAX,Math.max(1,next));
    var r=media.getBoundingClientRect();
    if(cx===undefined){cx=r.left+r.width/2;cy=r.top+r.height/2;}
    var ox=r.left+r.width/2-tx, oy=r.top+r.height/2-ty;
    var k=next/scale;
    tx=(cx-ox)-(cx-ox-tx)*k; ty=(cy-oy)-(cy-oy-ty)*k;
    scale=next; if(scale===1){tx=0;ty=0;}
    apply();
  }

  function down(e){
    ptrs[e.pointerId]={x:e.clientX,y:e.clientY};
    var ids=Object.keys(ptrs);
    if(ids.length===2){
      var a=ptrs[ids[0]],b=ptrs[ids[1]];
      pinch={d:Math.hypot(a.x-b.x,a.y-b.y),s:scale};drag=null;
    }else if(ids.length===1){
      drag={x:e.clientX,y:e.clientY,tx:tx,ty:ty};moved=false;
    }
  }
  function move(e){
    if(!ptrs[e.pointerId]) return;
    ptrs[e.pointerId]={x:e.clientX,y:e.clientY};
    var ids=Object.keys(ptrs);
    if(pinch&&ids.length===2){
      var a=ptrs[ids[0]],b=ptrs[ids[1]];
      zoomAt(pinch.s*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d,(a.x+b.x)/2,(a.y+b.y)/2);moved=true;
    }else if(drag&&scale>1){
      var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.abs(dx)+Math.abs(dy)>4) moved=true;
      tx=drag.tx+dx;ty=drag.ty+dy;apply();
    }
  }
  function up(e){
    delete ptrs[e.pointerId];
    if(Object.keys(ptrs).length<2) pinch=null;
    if(!Object.keys(ptrs).length) drag=null;
  }

  function wire(el,isImg){
    el.classList.add('lb-media');
    el.addEventListener('pointerdown',down);
    el.addEventListener('dragstart',function(e){e.preventDefault();});
    el.addEventListener('click',function(e){
      e.stopPropagation();
      if(moved){moved=false;e.preventDefault();return;}
      if(scale>1){e.preventDefault();reset();}
      else if(isImg) zoomAt(STEP,e.clientX,e.clientY);
    });
  }

  function show(el,caption,hint,from){
    if(!box) build();
    stage.innerHTML='';stage.appendChild(el);media=el;
    cap.textContent=caption||'';cap.hidden=!cap.textContent;
    box.querySelector('.lb-hint').textContent=hint;
    reset();
    source=from||null;
    lastFocus=document.activeElement;
    box.hidden=false;document.documentElement.classList.add('lb-open');
    closeBtn.focus();
  }
  function captionOf(el){
    var fig=el.closest('figure'),fc=fig&&fig.querySelector('figcaption');
    return fc?fc.textContent.trim():'';
  }

  function openImage(link){
    var img=link.querySelector('img'),el=document.createElement('img');
    el.src=link.getAttribute('href');el.alt=img?img.alt:'';
    wire(el,true);
    show(el,captionOf(link),'Scroll or click to zoom · drag to move · click outside to close');
  }

  function openVideo(v,withSound){
    var el=document.createElement('video');
    el.src=v.currentSrc||v.querySelector('source').src;
    el.poster=v.poster||'';
    el.controls=true;el.playsInline=true;el.loop=v.loop;
    el.muted=!withSound;
    if(v.getAttribute('aria-label')) el.setAttribute('aria-label',v.getAttribute('aria-label'));
    var t=v.currentTime||0;
    el.addEventListener('loadedmetadata',function(){ try{el.currentTime=t;}catch(e){} },{once:true});
    wire(el,false);
    if(!v.paused||withSound){ v.pause(); }
    show(el,captionOf(v),'Scroll to zoom · drag to move · click outside to close',v);
    if(!reduce||withSound){ var p=el.play(); if(p&&p.catch) p.catch(function(){}); }
  }

  function openEmbed(frame){
    var el=document.createElement('iframe');
    var src=frame.getAttribute('src');
    el.src=src+(src.indexOf('?')<0?'?':'&')+'autoplay=1';
    el.title=frame.title||'Video';el.allow=frame.getAttribute('allow')||'autoplay; fullscreen';
    el.setAttribute('allowfullscreen','');el.referrerPolicy='strict-origin-when-cross-origin';
    show(el,'','Click outside to close');
  }

  function close(){
    box.hidden=true;document.documentElement.classList.remove('lb-open');
    if(media&&media.tagName==='VIDEO'){ media.pause(); if(source&&source.loop&&source.autoplay&&!reduce){ try{source.currentTime=media.currentTime;}catch(e){} var p=source.play(); if(p&&p.catch) p.catch(function(){}); } }
    stage.innerHTML='';media=null;source=null;ptrs={};drag=pinch=null;
    if(lastFocus&&lastFocus.focus) lastFocus.focus();
  }

  /* images */
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href]');
    if(!a||!a.querySelector('img')||!IMG.test(a.getAttribute('href').split('?')[0])) return;
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0) return;   /* keep "open in new tab" */
    e.preventDefault();openImage(a);
  });

  /* looping clips in figures: the clip itself is the button */
  document.querySelectorAll('.p-figure > video').forEach(function(v){
    v.classList.add('lb-clip');v.tabIndex=0;v.setAttribute('role','button');
    v.setAttribute('title','Click to enlarge');
    v.addEventListener('click',function(){openVideo(v,false);});
    v.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){e.preventDefault();openVideo(v,false);} });
  });

  /* cover videos keep their own controls, so they get an Enlarge button */
  document.querySelectorAll('.p-cover.p-video').forEach(function(c){
    var v=c.querySelector('video'),f=c.querySelector('iframe');
    if(!v&&!f) return;
    var b=document.createElement('button');
    b.type='button';b.className='lb-expand';b.textContent='⤢ Enlarge';b.setAttribute('aria-label','Enlarge video');
    b.addEventListener('click',function(){ v?openVideo(v,true):openEmbed(f); });
    c.appendChild(b);
  });
})();
