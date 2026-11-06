// Somente feedback local. Sem API, storage ou conteúdo externo.
const feedback=document.querySelector('#studio-feedback');
let timer;
document.querySelectorAll('[data-feedback]').forEach(button=>button.addEventListener('click',()=>{
  feedback.textContent=button.dataset.feedback;feedback.hidden=false;
  clearTimeout(timer);timer=setTimeout(()=>feedback.hidden=true,4000);
}));
document.querySelector('#studio-form').addEventListener('submit',event=>{
  event.preventDefault();
  document.querySelector('#form-feedback').textContent='Exemplo salvo somente nesta tela. Nenhuma agenda foi alterada.';
  event.currentTarget.reset();
});
function currentSection(){
  document.querySelectorAll('.studio-sidebar nav a').forEach(a=>{
    if(a.hash===(location.hash||'#fundamentos'))a.setAttribute('aria-current','true');
    else a.removeAttribute('aria-current');
  });
}
window.addEventListener('hashchange',currentSection);currentSection();
