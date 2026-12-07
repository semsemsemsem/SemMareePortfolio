/* Lightbox: opens linked images in a window on the same page.
   - Click outside the picture, press Esc or use the × button to close.
   - Zoom: mouse wheel, click on the picture, or pinch on touch screens.
   - Drag to move around a zoomed picture.
   Any <a> that links to an image file and contains an <img> is picked up automatically. */
(function(){
  "use strict";
  var IMG=/\.(webp|png|jpe?g|gif|avif)$/i;
  var MAX=6, STEP=2.5;
  var box,stage,pic,cap,closeBtn,lastFocus;
  var scale=1,tx=0,ty=0,ptrs={},drag=null,pinch=null,moved=false;

  function build(){
    box=document.createElement('div');
    box.className='lb';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Image viewer');box.hidden=true;
    box.innerHTML='<button class="lb-close" type="button" aria-label="Close">×</button>'+
      '<div class="lb-stage"><img class="lb-img" alt=""></div>'+
      '<p class="lb-cap"></p><p class="lb-hint">Scroll or click to zoom · drag to move · click outside to close</p>';
    document.body.appendChild(box);
    stage=box.querySelector('.lb-stage');pic=box.querySelector('.lb-img');cap=box.querySelector('.lb-cap');closeBtn=box.querySelector('.lb-close');
    closeBtn.addEventListener('click',close);
    box.addEventListener('click',function(e){ if(e.target===box||e.target===stage) close(); });
    pic.addEventListener('click',function(e){
      e.stopPropagation();
      if(moved){moved=false;return;}
      if(scale>1) reset(); else zoomAt(STEP,e.clientX,e.clientY);
    });
    pic.addEventListener('dragstart',function(e){e.preventDefault();});
    stage.addEventListener('wheel',function(e){
      e.preventDefault();
      zoomAt(scale*Math.exp(-e.deltaY*0.0015),e.clientX,e.clientY);
    },{passive:false});
    pic.addEventListener('pointerdown',down);
    window.addEventListener('pointermove',move);
    window.addEventListener('pointerup',up);
    window.addEventListener('pointercancel',up);
    document.addEventListener('keydown',function(e){
      if(box.hidden) return;
      if(e.key==='Escape') close();
      else if(e.key==='Tab'){e.preventDefault();closeBtn.focus();}
      else if(e.key==='+'||e.key==='=') zoomAt(scale*1.4);
      else if(e.key==='-') zoomAt(scale/1.4);
    });
  }

  function apply(){
    pic.style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+')';
    box.classList.toggle('zoomed',scale>1);
  }
  function reset(){scale=1;tx=0;ty=0;apply();}
  /* zoom towards a screen point, keeping that point under the cursor */
  function zoomAt(next,cx,cy){
    next=Math.min(MAX,Math.max(1,next));
    var r=pic.getBoundingClientRect();
    if(cx===undefined){cx=r.left+r.width/2;cy=r.top+r.height/2;}
    var ox=r.left+r.width/2-tx, oy=r.top+r.height/2-ty;   /* untransformed centre */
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
    pic.setPointerCapture&&pic.setPointerCapture(e.pointerId);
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

  function open(link){
    if(!box) build();
    var img=link.querySelector('img'), fig=link.closest('figure');
    var fc=fig&&fig.querySelector('figcaption');
    pic.src=link.getAttribute('href');
    pic.alt=img?img.alt:'';
    cap.textContent=fc?fc.textContent.trim():'';
    cap.hidden=!cap.textContent;
    reset();
    lastFocus=document.activeElement;
    box.hidden=false;document.documentElement.classList.add('lb-open');
    closeBtn.focus();
  }
  function close(){
    box.hidden=true;document.documentElement.classList.remove('lb-open');
    pic.removeAttribute('src');ptrs={};drag=pinch=null;
    if(lastFocus&&lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href]');
    if(!a||!a.querySelector('img')||!IMG.test(a.getAttribute('href').split('?')[0])) return;
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0) return;   /* keep "open in new tab" */
    e.preventDefault();open(a);
  });
})();
