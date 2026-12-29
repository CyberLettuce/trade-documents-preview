// This small script still runs when a dependency of the Vue app fails to load.
(() => {
  const opening=document.getElementById('td-opening');
  const lang=document.documentElement.lang;
  const copy={
    nl:['We konden uw portaal niet openen','Controleer uw verbinding en probeer het opnieuw.','Opnieuw proberen','Land kiezen','Contact met de helpdesk'],
    et:['Portaali ei saanud avada','Kontrolli võrguühendust ja proovi uuesti.','Proovi uuesti','Vali riik','Võta ühendust kasutajatoega']
  }[lang]||['We couldn’t open your portal','Check your connection and try again.','Try again','Choose a country','Contact Support'];
  function failed(){
    if(!opening.isConnected||opening.dataset.failed)return;
    opening.dataset.failed='true';
    opening.setAttribute('role','alert');
    opening.querySelector('.td-start-detail').innerHTML='<h2>'+copy[0]+'</h2><p>'+copy[1]+'</p><div class="button-row"><button type="button" class="primary">'+copy[2]+'</button><a href="../">'+copy[3]+'</a></div>';
    opening.querySelector('button').onclick=()=>location.reload();
    // Keep the main recovery links usable even when offline.
    import('./support-email.js').then(({supportMessage,incident})=>{
      const link=document.createElement('a');
      const country=document.title.split(' · ')[1];
      const role=location.hash.startsWith('#/exporter')?'Exporter':'Chamber';
      link.href=supportMessage({country,role,page:'Opening portal',language:lang,version:document.querySelector('[name="application-version"]').content,agent:navigator.userAgent},incident('service')).mailto;
      link.textContent=copy[4];
      opening.querySelector('.button-row').append(link);
    }).catch(()=>{});
  }
  const timeout=setTimeout(failed,20000);
  import('./app.js?v=portal-feedback-1').then(()=>opening.remove(),failed).finally(()=>clearTimeout(timeout));
})();
