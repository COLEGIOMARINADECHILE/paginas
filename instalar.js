'use strict';
(()=>{
  const button=document.getElementById('install');
  const guide=document.getElementById('installGuide');
  const standalone=matchMedia('(display-mode: standalone)');
  let promptEvent;
  function installed(){ button.hidden=true; promptEvent=null; }
  if(standalone.matches||navigator.standalone)installed();
  standalone.addEventListener('change',()=>{button.hidden=standalone.matches||!!navigator.standalone});
  const hosted=window.isSecureContext && /^https?:$/.test(location.protocol);
  document.getElementById('localWarning').hidden=hosted;
  const android=/Android/i.test(navigator.userAgent);
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  document.getElementById('iphone').hidden=android;
  document.getElementById('android').hidden=apple;
  document.getElementById('computer').hidden=android||apple;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e});
  window.addEventListener('appinstalled',()=>{installed();guide.close()});
  button.onclick=async()=>{
    if(promptEvent){
      const event=promptEvent;
      promptEvent=null;
      try {
        await event.prompt();
        if((await event.userChoice).outcome==='accepted')installed();
        return;
      } catch { /* Si el navegador ya descartó el evento, mostrar la guía. */ }
    }
    guide.showModal();
  };
  if(hosted && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(e=>console.warn('No se pudo preparar el acceso sin conexión.',e));
})();
