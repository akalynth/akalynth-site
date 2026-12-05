// AKALYNTH site progressive enhancement.
(function(){
  var b=document.querySelector('.burger'),n=document.getElementById('nav');
  if(b&&n){b.hidden=false;b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',o)});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&n.classList.contains('open')){n.classList.remove('open');b.setAttribute('aria-expanded','false');b.focus()}})}
  var account=document.querySelector('.account-control'), cta=document.querySelector('.hdr-cta'), navList=n&&n.querySelector('ul');
  if(account&&cta&&navList){var item=document.createElement('li');item.className='mobile-account';var mq=window.matchMedia('(max-width:1099px)');function placeAccount(){if(mq.matches){navList.appendChild(item);item.appendChild(account)}else{cta.insertBefore(account,cta.firstChild);item.remove()}}placeAccount();mq.addEventListener('change',placeAccount)}
  document.querySelectorAll('[data-android-published]').forEach(function(hook){
    var display=hook.parentElement.querySelector('[data-published-display]');
    if(!display)return;
    function updatePublished(){
      var raw=hook.textContent, date=new Date(raw);
      display.textContent=raw;
      display.setAttribute('datetime',raw);
      if(raw.trim()&&!isNaN(date.getTime())){
        var months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        display.textContent=date.getUTCDate()+' '+months[date.getUTCMonth()]+' '+date.getUTCFullYear()+', '+String(date.getUTCHours()).padStart(2,'0')+':'+String(date.getUTCMinutes()).padStart(2,'0')+' UTC';
      }
    }
    updatePublished();
    new MutationObserver(updatePublished).observe(hook,{characterData:true,childList:true,subtree:true});
  });
  var forum=document.getElementById('forum-root');
  if(forum){forum.querySelectorAll('h1').forEach(function(h){var replacement=document.createElement('h2');replacement.className=h.className;replacement.textContent=h.textContent;h.replaceWith(replacement)})}
  var accountTabs=document.querySelector('[data-page=account] nav.tabs');
  if(accountTabs){var view=new URLSearchParams(location.search).get('view');var active=location.hash==='#characters'?2:view==='register'?1:0;accountTabs.querySelectorAll('a')[active].setAttribute('aria-current','page')}
  document.querySelectorAll('[role=tablist]').forEach(function(tl){
    var tabs=[].slice.call(tl.querySelectorAll('[role=tab]'));
    function sel(t){tabs.forEach(function(x){var on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;document.getElementById(x.getAttribute('aria-controls')).hidden=!on});t.focus()}
    tabs.forEach(function(t,i){t.addEventListener('click',function(){sel(t)});t.addEventListener('keydown',function(e){if(e.key==='ArrowRight')sel(tabs[(i+1)%tabs.length]);if(e.key==='ArrowLeft')sel(tabs[(i-1+tabs.length)%tabs.length])})});
    var h=location.hash.slice(1),m=tabs.filter(function(t){return t.getAttribute('aria-controls')===h})[0];if(m)sel(m);
  });
  document.querySelectorAll('[data-copy]').forEach(function(btn){btn.addEventListener('click',function(){
    var src=document.getElementById(btn.getAttribute('data-copy'));var txt=src.value||src.textContent;
    if(navigator.clipboard)navigator.clipboard.writeText(txt.trim());var s=btn.querySelector('.st');if(s)s.textContent=' — copied'})});
})();
