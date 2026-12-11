/* Booking opens the existing Module B explorer in place. No duplicate maps or route engines. */
(() => {
  'use strict';
  const $id=id=>document.getElementById(id);
  const booking=$id('page-booking'), safety=$id('page-safety'), pickup=$id('bPickup'), drop=$id('bDrop');
  if(!booking||!safety||!pickup||!drop)return;
  const home=document.createComment('Module B standalone position');safety.before(home);
  const host=document.createElement('div');host.id='bspPanel';host.hidden=true;booking.append(host);
  const back=safety.querySelector('.route-back');
  const explanation=document.createElement('p');explanation.className='bsp-explanation';
  const section=document.createElement('div');section.className='bsp-entry';
  const copy=document.createElement('small');
  const toggle=document.createElement('button');toggle.type='button';toggle.id='bspToggle';toggle.className='btn btn-ghost btn-sm';
  toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',host.id);
  const inline=document.createElement('section');inline.id='bspInline';inline.setAttribute('aria-labelledby','bspInlineTitle');
  const heading=document.createElement('h3');heading.id='bspInlineTitle';
  const status=document.createElement('p');status.className='bsp-inline-status';status.setAttribute('role','status');
  const cards=document.createElement('div');cards.className='bsp-cards';
  inline.append(heading,status,cards);section.append(toggle,copy,inline);drop.closest('.field').after(section);
  const i18n=(en,kn)=>document.documentElement.lang==='kn'?kn:en;
  const labels=()=>{
    heading.textContent=i18n('Route comparison','ಮಾರ್ಗಗಳ ಹೋಲಿಕೆ');
    toggle.textContent=i18n('Preview route safety','ಮಾರ್ಗದ ಸುರಕ್ಷತೆ ನೋಡಿ');
    copy.textContent=i18n('Compare below, or open the full safety map for more detail. Your booking and fare stay unchanged.','ಪೂರ್ಣ ಸುರಕ್ಷತಾ ನಕ್ಷೆಯನ್ನು ಇಲ್ಲಿಯೇ ತೆರೆಯಿರಿ. ಮಾರ್ಗ ಹೋಲಿಕೆಯಿಂದ ಬುಕಿಂಗ್ ಅಥವಾ ದರ ಬದಲಾಗುವುದಿಲ್ಲ.');
    explanation.textContent=i18n('Shortest prioritizes distance. Balanced weighs distance and historical risk. Lower Estimated Risk weighs historical risk more. If the paths match, there is no different route to choose among those results. For a different example, tap Try sample route.','ಕಡಿಮೆ ದೂರದ ಆಯ್ಕೆಯು ದೂರಕ್ಕೆ ಆದ್ಯತೆ ನೀಡುತ್ತದೆ. ಸಮತೋಲನವು ದೂರ ಮತ್ತು ಐತಿಹಾಸಿಕ ಅಪಾಯವನ್ನು ಪರಿಗಣಿಸುತ್ತದೆ. ಕಡಿಮೆ ಅಂದಾಜು ಅಪಾಯದ ಆಯ್ಕೆಯು ಐತಿಹಾಸಿಕ ಅಪಾಯಕ್ಕೆ ಹೆಚ್ಚು ಮಹತ್ವ ನೀಡುತ್ತದೆ. ಮಾರ್ಗಗಳು ಒಂದೇ ಆಗಿದ್ದರೆ ಬೇರೆ ಆಯ್ಕೆ ಇಲ್ಲ. ಬೇರೆ ಉದಾಹರಣೆಗಾಗಿ ಮಾದರಿ ಮಾರ್ಗವನ್ನು ಪ್ರಯತ್ನಿಸಿ.');
  };
  labels();new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const close=()=>{
    if(host.hidden)return;
    home.after(safety);safety.classList.remove('on');host.hidden=true;explanation.remove();
    toggle.setAttribute('aria-expanded','false');
  };
  const go=App.go;
  App.go=function(...args){close();return go.apply(this,args);};
  // In the embedded view, return focus to the booking form without re-preparing it.
  back?.addEventListener('click',event=>{if(!host.hidden){event.preventDefault();event.stopImmediatePropagation();close();toggle.focus();toggle.scrollIntoView({block:'center'});}},true);
  let focusRoute=null;
  $id('routes').addEventListener('safeher:routes',()=>{
    if(host.hidden||!focusRoute)return;
    const type=focusRoute;focusRoute=null;
    host.querySelector(`.route-card[data-route="${type}"] .cs-open-map`)?.click();
  });
  function openExplorer(type=null){
    focusRoute=type;
    if(!host.hidden&&!type){host.scrollIntoView({block:'start'});return;}
    host.hidden=false;safety.classList.add('on');host.append(safety);
    safety.querySelector('.cs-note')?.after(explanation);
    toggle.setAttribute('aria-expanded','true');openSafeHerRouteMap();
    const pairs=[[$id('location'),pickup.value.trim()],[$id('destination'),drop.value.trim()]];
    for(const [el,value] of pairs){el.value=value;el.dispatchEvent(new Event('input'));}
    const date=$id('bDate').value,time=$id('bTime').value;
    if(date&&time)$id('time').value=`${date}T${time.slice(0,5)}`;
    host.scrollIntoView({block:'start'});
    if(pairs.every(([,value])=>value)&&!$id('searchBtn').disabled)$id('searchBtn').click();
  }
  toggle.addEventListener('click',()=>openExplorer());

  // Recalculate only when an endpoint changes. This doesn't submit the form or change any field.
  let snapshot,timer,revision=0;
  function refreshInline(){
    if(!booking.classList.contains('on'))return;
    const origin=pickup.value.trim(),destination=drop.value.trim(),next=JSON.stringify([origin,destination]);
    if(next===snapshot)return;
    snapshot=next;const id=++revision;
    clearTimeout(timer);cards.replaceChildren();
    if(!origin||!destination){status.textContent=i18n('Enter both locations to compare routes here.','ಇಲ್ಲಿ ಮಾರ್ಗಗಳನ್ನು ಹೋಲಿಸಲು ಎರಡೂ ಸ್ಥಳಗಳನ್ನು ನಮೂದಿಸಿ.');return;}
    status.textContent=i18n('Comparing routes…','ಮಾರ್ಗಗಳನ್ನು ಹೋಲಿಸಲಾಗುತ್ತಿದೆ…');
    timer=setTimeout(async()=>{
      const current=()=>id===revision&&booking.classList.contains('on')&&pickup.value.trim()===origin&&drop.value.trim()===destination;
      if(!current()){if(id===revision)snapshot=null;return;}
      try{
        if(!SafeHerBookingCards)openSafeHerRouteMap();
        await SafeHerBookingCards(origin,destination,cards,openExplorer,current);
        if(current())status.textContent=i18n('Historical indicators only. ETA is illustrative, not based on live traffic.','ಐತಿಹಾಸಿಕ ಸೂಚಕಗಳು ಮಾತ್ರ. ಆಗಮನದ ಅಂದಾಜು ನೇರ ಸಂಚಾರದ ಆಧಾರದಲ್ಲಿಲ್ಲ.');
      }catch(e){
        if(!current())return;
        const problem=String(e?.message||'');
        status.textContent=/outside|boundary|study area/i.test(problem)?i18n('Outside the central Bengaluru study area.','ಕೇಂದ್ರ ಬೆಂಗಳೂರು ಅಧ್ಯಯನ ಪ್ರದೇಶದ ಹೊರಗೆ.'):
          /not found|landmark/i.test(problem)?i18n('Choose a listed landmark or enter latitude, longitude.','ಪಟ್ಟಿಯಲ್ಲಿರುವ ಸ್ಥಳ ಅಥವಾ ಅಕ್ಷಾಂಶ, ರೇಖಾಂಶ ನಮೂದಿಸಿ.'):
          /too close/i.test(problem)?i18n('These locations use the same mapped road point. Choose a pickup or drop-off a little farther away.','ಈ ಸ್ಥಳಗಳು ನಕ್ಷೆಯಲ್ಲಿರುವ ಒಂದೇ ರಸ್ತೆ ಬಿಂದುವನ್ನು ಬಳಸುತ್ತವೆ. ಸ್ವಲ್ಪ ದೂರದ ಪಿಕಪ್ ಅಥವಾ ಇಳಿಯುವ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.'):
          i18n('No route comparison is available for these locations. You can continue booking as before.','ಈ ಸ್ಥಳಗಳಿಗೆ ಮಾರ್ಗ ಹೋಲಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ನೀವು ಎಂದಿನಂತೆ ಬುಕಿಂಗ್ ಮುಂದುವರಿಸಬಹುದು.');
      }
    },300);
  }
  for(const input of [pickup,drop])input.addEventListener('input',refreshInline);
  new MutationObserver(refreshInline).observe(booking,{attributes:true,attributeFilter:['class']});
  // The existing browser-location control can fill the pickup without firing an input event.
  setInterval(refreshInline,500);
  $id('csEtaSpeed').addEventListener('change',()=>{snapshot=null;refreshInline();});
  refreshInline();
})();
