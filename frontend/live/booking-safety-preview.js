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
  section.append(toggle,copy);drop.closest('.field').after(section);
  const i18n=(en,kn)=>document.documentElement.lang==='kn'?kn:en;
  const labels=()=>{
    toggle.textContent=i18n('Preview route safety','ಮಾರ್ಗದ ಸುರಕ್ಷತೆ ನೋಡಿ');
    copy.textContent=i18n('Open the full safety map here. Comparing routes does not change your booking or fare.','ಪೂರ್ಣ ಸುರಕ್ಷತಾ ನಕ್ಷೆಯನ್ನು ಇಲ್ಲಿಯೇ ತೆರೆಯಿರಿ. ಮಾರ್ಗ ಹೋಲಿಕೆಯಿಂದ ಬುಕಿಂಗ್ ಅಥವಾ ದರ ಬದಲಾಗುವುದಿಲ್ಲ.');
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
  toggle.addEventListener('click',()=>{
    if(!host.hidden){host.scrollIntoView({block:'start'});return;}
    host.hidden=false;safety.classList.add('on');host.append(safety);
    safety.querySelector('.cs-note')?.after(explanation);
    toggle.setAttribute('aria-expanded','true');openSafeHerRouteMap();
    const pairs=[[$id('location'),pickup.value.trim()],[$id('destination'),drop.value.trim()]];
    for(const [el,value] of pairs){el.value=value;el.dispatchEvent(new Event('input'));}
    const date=$id('bDate').value,time=$id('bTime').value;
    if(date&&time)$id('time').value=`${date}T${time.slice(0,5)}`;
    host.scrollIntoView({block:'start'});
    if(pairs.every(([,value])=>value)&&!$id('searchBtn').disabled)$id('searchBtn').click();
  });
})();
