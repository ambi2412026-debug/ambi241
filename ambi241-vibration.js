/* AMBI241 — vibration des notifications (Android/Chrome ; iPhone ne supporte pas) */
(function(){
  'use strict';
  var P={message:[120,60,120],friend_request:[100,50,100,50,200],paiement:[80,40,80,40,240],alert:[300,100,300,100,300,100,500],default:[200,100,200]};
  function actif(){try{return localStorage.getItem('ambi241_vibration')!=='0';}catch(e){return true;}}
  function vib(p){try{if(actif()&&navigator.vibrate)navigator.vibrate(p);}catch(e){}}
  window.ambiVibrate=function(type){vib(P[type]||P.default);};
  /* Appel entrant : vibre en boucle tant que l'écran est affiché (max 40 s) */
  var boucle=null,debut=0;
  function visible(el){if(!el)return false;var s=getComputedStyle(el);if(s.display==='none'||s.visibility==='hidden')return false;var r=el.getBoundingClientRect();return r.width>0&&r.height>0;}
  function stop(){if(boucle){clearInterval(boucle);boucle=null;}try{navigator.vibrate&&navigator.vibrate(0);}catch(e){}}
  setInterval(function(){
    var v=visible(document.getElementById('ambiIncomingCall'));
    if(v&&!boucle){debut=Date.now();vib([600,300,600]);boucle=setInterval(function(){if(Date.now()-debut>40000){stop();return;}vib([600,300,600]);},1500);}
    else if(!v&&boucle){stop();}
  },600);
})();
