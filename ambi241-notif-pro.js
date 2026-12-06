/* AMBI241 — notifications PRO : réglages son/vibration/volume, ne pas déranger, badge, aide permission */
(function(){
  'use strict';
  var KEY='ambi241_notif_pro';
  function load(){try{var s=JSON.parse(localStorage.getItem(KEY)||'{}');return{sound:s.sound!==false,vibration:s.vibration!==false,volume:typeof s.volume==='number'?s.volume:65,dnd:{on:!!(s.dnd&&s.dnd.on),from:(s.dnd&&s.dnd.from)||'22:00',to:(s.dnd&&s.dnd.to)||'07:00'}};}catch(e){return{sound:true,vibration:true,volume:65,dnd:{on:false,from:'22:00',to:'07:00'}};}}
  var S=load();
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(S));localStorage.setItem('ambi241_vibration',S.vibration?'1':'0');}catch(e){}
    try{if('serviceWorker' in navigator&&window.caches){navigator.serviceWorker.ready.then(function(reg){return caches.open('ambi241-notif-settings').then(function(c){return c.put(reg.scope+'__notif_settings__',new Response(JSON.stringify(S),{headers:{'Content-Type':'application/json'}}));});}).catch(function(){});}}catch(e){}
  }
  function mins(h){var p=String(h||'0:0').split(':');return (parseInt(p[0],10)||0)*60+(parseInt(p[1],10)||0);}
  function inDnd(){if(!S.dnd.on)return false;var d=new Date(),n=d.getHours()*60+d.getMinutes(),a=mins(S.dnd.from),b=mins(S.dnd.to);return a<=b?(n>=a&&n<b):(n>=a||n<b);}
  function vol(){return Math.max(0.02,Math.min(0.5,S.volume/100*0.35));}
  window.ambiNotifMode=function(type){
    var urgent=/alert|urgent/.test(String(type||''));
    var calme=inDnd()&&!urgent;
    return {sound:S.sound&&!calme,vib:S.vibration&&!calme,vol:vol()};
  };
  var ctx=null;
  function testSon(){
    try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();
      if(S.sound){[[660,0.07,0],[880,0.12,0.1]].forEach(function(n){var o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);o.frequency.value=n[0];var t=ctx.currentTime+n[2];g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol(),t+0.01);g.gain.exponentialRampToValueAtTime(0.001,t+n[1]);o.start(t);o.stop(t+n[1]+0.02);});}
    }catch(e){}
    if(S.vibration&&navigator.vibrate){try{navigator.vibrate([200,100,200]);}catch(e){}}
  }
  function testNotif(){
    if(!('Notification' in window)||Notification.permission!=='granted'){alert('Activez d\'abord les notifications.');return;}
    navigator.serviceWorker.ready.then(function(reg){return reg.showNotification('AMBI241 🔔',{body:'Test de notification — tout fonctionne !',icon:'./icon-192.png',tag:'ambi241-test',renotify:true,vibrate:S.vibration?[200,100,200]:undefined});}).catch(function(){});
  }
  function tg(id,on){return '<label class="notif-toggle"><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'><span class="notif-toggle-slider"></span></label>';}
  function row(l,s,c){return '<div class="notif-pref-row"><div><div class="notif-pref-label">'+l+'</div><div class="notif-pref-sub">'+s+'</div></div>'+c+'</div>';}
  function box(){
    var el=document.createElement('div');el.id='notifProBox';
    el.style.cssText='margin-bottom:.7rem;padding:.5rem .6rem;border:1px solid rgba(0,229,255,.25);border-radius:12px;';
    el.innerHTML='<div style="font-size:.72rem;color:var(--cyan);margin-bottom:.3rem;font-weight:700;">⚙️ Son, vibration & silence</div>'
      +'<div id="npPerm" style="font-size:.68rem;margin:.2rem 0 .4rem;"></div>'
      +row('🔊 Sonnerie','Son quand l\'appli est ouverte',tg('npSound',S.sound))
      +row('📳 Vibration','Android uniquement',tg('npVib',S.vibration))
      +row('🔉 Volume','<input type="range" id="npVol" min="10" max="100" value="'+S.volume+'" style="width:140px;">','')
      +row('🌙 Ne pas déranger','Sauf alertes urgentes',tg('npDnd',S.dnd.on))
      +row('De / À','<input type="time" id="npFrom" value="'+S.dnd.from+'"> <input type="time" id="npTo" value="'+S.dnd.to+'">','')
      +'<div style="display:flex;gap:.4rem;margin-top:.5rem;"><button type="button" id="npTest" style="flex:1;padding:.45rem;border-radius:10px;border:1px solid rgba(0,229,255,.3);background:rgba(0,229,255,.08);color:var(--cyan);font-size:.72rem;">▶ Tester le son</button><button type="button" id="npTestN" style="flex:1;padding:.45rem;border-radius:10px;border:1px solid rgba(0,229,255,.3);background:rgba(0,229,255,.08);color:var(--cyan);font-size:.72rem;">🔔 Tester une notif</button></div>';
    el.addEventListener('change',function(e){var t=e.target.id;
      if(t==='npSound')S.sound=e.target.checked;else if(t==='npVib'){S.vibration=e.target.checked;if(S.vibration&&navigator.vibrate)try{navigator.vibrate(120);}catch(x){}}
      else if(t==='npDnd')S.dnd.on=e.target.checked;else if(t==='npFrom')S.dnd.from=e.target.value;else if(t==='npTo')S.dnd.to=e.target.value;
      save();});
    el.addEventListener('input',function(e){if(e.target.id==='npVol'){S.volume=parseInt(e.target.value,10)||65;save();}});
    el.addEventListener('click',function(e){if(e.target.id==='npTest')testSon();if(e.target.id==='npTestN')testNotif();});
    return el;
  }
  function perm(){
    var d=document.getElementById('npPerm');if(!d)return;
    if(!('Notification' in window)){d.style.color='#fbbf24';d.textContent='📱 iPhone : ajoutez d\'abord l\'appli à l\'écran d\'accueil (Partager → Sur l\'écran d\'accueil).';}
    else if(Notification.permission==='denied'){d.style.color='#f87171';d.textContent='🚫 Notifications bloquées. Touchez le cadenas près de l\'adresse → Autorisations → Notifications → Autoriser.';}
    else if(Notification.permission==='default'){d.style.color='#fbbf24';d.textContent='🔔 Notifications pas encore activées.';}
    else{d.style.color='#34d399';d.textContent='✅ Notifications autorisées.';}
  }
  setInterval(function(){var p=document.getElementById('notifPrefsPanel');if(!p)return;if(!document.getElementById('notifProBox')){p.insertBefore(box(),p.firstChild);}perm();},1000);
  setInterval(function(){try{if(typeof loadNotifs!=='function'||!navigator.setAppBadge)return;var n=loadNotifs().filter(function(x){return x.unread;}).length;if(n>0)navigator.setAppBadge(n);else if(navigator.clearAppBadge)navigator.clearAppBadge();}catch(e){}},5000);
  save();
})();
