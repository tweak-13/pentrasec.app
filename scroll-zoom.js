/* PentraSec — visible scroll-driven pinch zoom.
   Native vertical scrolling stays in control; each section scales as it approaches
   the viewport centre, then scales back as the reader moves past it. */
(function(){
  'use strict';
  var media=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)');
  var sections=[];
  var queued=false;
  function collect(){
    sections=Array.prototype.slice.call(document.querySelectorAll('main > section, footer.footer'));
    update();
  }
  function update(){
    queued=false;
    if(media&&media.matches){
      sections.forEach(function(s){s.style.transform='none';s.style.opacity='1';});
      return;
    }
    var vh=window.innerHeight||800;
    var center=vh*.5;
    sections.forEach(function(section){
      var rect=section.getBoundingClientRect();
      var sectionCenter=rect.top+Math.min(rect.height,vh)*.5;
      var distance=Math.abs(sectionCenter-center);
      var influence=Math.max(0,1-distance/(vh*1.05));
      /* A stronger 0.88 → 1.06 scale makes the zoom unmistakable. */
      var scale=.88+(influence*.18);
      section.style.transform='scale('+scale.toFixed(4)+')';
      section.style.transformOrigin='50% 50%';
      section.style.opacity=(.92+(influence*.08)).toFixed(3);
      section.style.willChange='transform, opacity';
    });
  }
  function schedule(){if(queued)return;queued=true;window.requestAnimationFrame(update);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',collect,{once:true});
  else collect();
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('pageshow',schedule);
  if(media&&media.addEventListener)media.addEventListener('change',schedule);
  if('ResizeObserver' in window){
    var observer=new ResizeObserver(schedule);
    document.querySelectorAll('main > section, footer.footer').forEach(function(el){observer.observe(el);});
  }
})();