(() => {
  if(!window.desktopWindow)return;
  const close=document.createElement('button');
  close.type='button';close.id='desktopClose';close.textContent='×';
  close.setAttribute('aria-label','Close Vine');close.title='Close Vine';
  close.addEventListener('click',()=>window.desktopWindow.close());
  document.getElementById('sideActions').append(close);
  let frame=0;
  function publish(){
    frame=0;
    const boxes=['canvas','bubble','hookPreview','popup'].map(id=>document.getElementById(id)).filter(e=>e&&!e.hidden).map(e=>{
      const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};
    });
    window.desktopWindow.regions(boxes);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(publish);}
  new MutationObserver(schedule).observe(document.body,{subtree:true,attributes:true,attributeFilter:['style','hidden','class']});
  new ResizeObserver(schedule).observe(document.getElementById('canvas'));
  window.addEventListener('resize',schedule);
  document.addEventListener('pointerdown',()=>window.desktopWindow.dragging(true),true);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,()=>{window.desktopWindow.dragging(false);schedule();},true);
  document.addEventListener('animationend',schedule,true);
  document.addEventListener('transitionend',schedule,true);
  schedule();
})();
