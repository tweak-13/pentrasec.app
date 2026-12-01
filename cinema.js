
/* PentraSec — cinematic, scroll-controlled story sequence */
(function(){
  'use strict';
  var root=document.documentElement;
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var main=document.querySelector('main');
  if(!main)return;
  var beats=[
    {id:'overview',name:'THE SIGNAL',title:'A signal appears in the noise.'},
    {id:'capabilities',name:'THE EXPOSURE',title:'The attack surface comes into view.'},
    {id:'methodology',name:'THE INVESTIGATION',title:'Every weakness has a story.'},
    {id:'platform',name:'THE INTELLIGENCE',title:'Evidence becomes understanding.'},
    {id:'research',name:'THE DEEP DIVE',title:'Look beyond the obvious.'},
    {id:'about',name:'THE RESPONSE',title:'Precision. Validation. Control.'},
    {id:'contact',name:'THE NEXT MOVE',title:'Secure what matters next.'}
  ];
  var stage=document.createElement('div');
  stage.className='ps-cinema';
  stage.setAttribute('aria-hidden','true');
  stage.innerHTML='<div class="ps-cinema__camera"><div class="ps-cinema__tunnel"><i class="ps-cinema__ring"></i><i class="ps-cinema__ring"></i><i class="ps-cinema__ring"></i><i class="ps-cinema__core"></i><i class="ps-cinema__beam"></i><i class="ps-cinema__beam"></i></div><div class="ps-cinema__data"></div></div><div class="ps-cinema__scan"></div><div class="ps-cinema__caption"><span></span><strong></strong></div><div class="ps-cinema__progress"><i></i></div>';
  document.body.appendChild(stage);
  var camera=stage.querySelector('.ps-cinema__camera');
  var caption=stage.querySelector('.ps-cinema__caption');
  var data=stage.querySelector('.ps-cinema__data');
  var progress=stage.querySelector('.ps-cinema__progress i');
  for(var i=0;i<34;i++){
    var f=document.createElement('i');f.className='ps-cinema__fragment';
    f.style.setProperty('--x',(Math.random()*100)+'%');
    f.style.setProperty('--y',(Math.random()*100)+'%');
    f.style.setProperty('--z',((Math.random()-.5)*1100)+'px');
    f.style.setProperty('--r',(Math.random()*180-90)+'deg');
    f.style.setProperty('--o',(Math.random()*.45+.12).toFixed(2));
    data.appendChild(f);
  }
  var sections=Array.prototype.slice.call(main.querySelectorAll(':scope > section'));
  var last=-1,raf=0;
  function update(){
    raf=0;
    var y=window.scrollY||0,vh=window.innerHeight||800;
    var max=Math.max(1,document.documentElement.scrollHeight-vh);
    var p=Math.max(0,Math.min(1,y/max));
    var index=Math.min(beats.length-1,Math.floor(p*beats.length));
    var local=p*beats.length-index;
    if(index!==last){
      last=index;
      caption.querySelector('span').textContent='SEQUENCE '+String(index+1).padStart(2,'0')+' / 0'+beats.length+'  —  '+beats[index].name;
      caption.querySelector('strong').textContent=beats[index].title;
    }
    var direction=window.__psScrollDirection||1;
    camera.style.setProperty('--ps-cam-y',(Math.sin(p*Math.PI*8)*18).toFixed(1));
    camera.style.setProperty('--ps-cam-z',(-p*680+Math.sin(local*Math.PI)*-180).toFixed(1)+'px');
    camera.style.setProperty('--ps-cam-pitch',(Math.sin(p*Math.PI*4)*5).toFixed(2)+'deg');
    camera.style.setProperty('--ps-cam-yaw',(Math.sin(p*Math.PI*3)*8).toFixed(2)+'deg');
    stage.style.setProperty('--ps-core-scale',(1+Math.sin(p*Math.PI*beats.length)*.35).toFixed(3));
    stage.querySelectorAll('.ps-cinema__ring').forEach(function(r,n){
      r.style.opacity=(.18+Math.abs(Math.sin((p*beats.length+n)*Math.PI*.7))*.5).toFixed(3);
      r.style.transform='translate(-50%,-50%) rotateX('+(72+n*8)+'deg) rotateZ('+(p*360*(n%2?-.7:1)+n*34)+'deg) translateZ('+((n-1)*190-p*420)+'px) scale('+(1+local*.16+n*.04)+')';
    });
    progress.style.transform='scaleX('+p.toFixed(4)+')';
    stage.style.setProperty('--ps-film-progress',p.toFixed(4));
    data.style.transform='translate3d(0,'+(-p*260)+'px,'+(-p*360)+'px) rotateY('+(p*24)+'deg)';
    sections.forEach(function(s,i){
      var r=s.getBoundingClientRect();
      var center=r.top+r.height*.5;
      var focus=Math.max(0,1-Math.abs(center-vh*.5)/(vh*.95));
      s.style.setProperty('--ps-story-focus',focus.toFixed(3));
    });
  }
  function request(){if(!raf)raf=requestAnimationFrame(update);}
  var prev=window.scrollY||0;
  window.addEventListener('scroll',function(){
    var now=window.scrollY||0;
    window.__psScrollDirection=now>=prev?1:-1;
    prev=now;request();
  },{passive:true});
  window.addEventListener('resize',request,{passive:true});
  update();
})();
