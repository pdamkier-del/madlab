const updateBox = document.querySelector('#app-update');
const updateButton = document.querySelector('#apply-update');
let registration;
let applying = false;
function offerUpdate() {
  updateBox.hidden = false;
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if (applying) location.reload();
    else offerUpdate(); // Never discard another tab's unfinished form automatically.
  });
  updateButton.addEventListener('click',()=>{
    applying = true;
    if (registration?.waiting) registration.waiting.postMessage({type:'APPLY_UPDATE'});
    else location.reload();
  });
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
    registration = reg;
    if (reg.waiting) offerUpdate();
    reg.addEventListener('updatefound',()=>{
      const installing=reg.installing;
      installing?.addEventListener('statechange',()=>{
        if (installing.state==='installed' && navigator.serviceWorker.controller) offerUpdate();
      });
    });
  }).catch(()=>{
    // The local cookbook remains usable; no false claim that offline caching succeeded.
  });
}
