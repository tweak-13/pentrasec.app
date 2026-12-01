/* PentraSec — restrained scroll-zoom transitions.
   Native page scrolling remains in control; sections gently approach the reader. */
(function(){
  'use strict';
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sections=[];
  var queued=false;
  function collect(){
    sections=Array.prototype.slice.call(document.querySelectorAll('main > section, footer.footer'));
    update();
  }
  function update(){
    queued=false;
    if(reduce){sections.forEach(function(s){s.style.transform='none';s.style.opacity='1';});return;}
    var vh=window.innerHeight||800;
    var center=vh*.52;
    sections.forEach(function(section){
      var rect=section.getBoundingClientRect();
      var sectionCenter=rect.top+Math.min(rect.height,vh)*.5;
      var distance=Math.abs(sectionCenter-center);
      var influence=Math.max(0,1-distance/(vh*.92));
      var scale=.965+(influence*.035);
      var opacity=.76+(influence*.24);
      section.style.setProperty('--ps-scroll-scale',scale.toFixed(4));
      section.style.setProperty('--ps-scroll-opacity',opacity.toFixed(3));
      section.style.transform='scale('+scale.toFixed(4)+')';
      section.style.opacity=opacity.toFixed(3);
      section.style.transformOrigin='50% 50%';
      section.style.willChange='transform, opacity';
    });
  }
  function schedule(){if(queued)return;queued=true;window.requestAnimationFrame(update);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',collect,{once:true});
  else collect();
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('pageshow',schedule);
  if('ResizeObserver' in window){
    var observer=new ResizeObserver(schedule);
    document.querySelectorAll('main > section, footer.footer').forEach(function(el){observer.observe(el);});
  }
})();