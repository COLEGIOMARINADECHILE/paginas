'use strict';
(() => {
  const panel=$('panel');
  let activation=/^#activar=([a-f0-9]{64})$/.exec(location.hash)?.[1]||'';
  if(activation)history.replaceState(null,'',location.pathname+location.search);
  const icons={CalendarDays:'Calendario',UsersRound:'Personas',ClipboardCheck:'Pauta',Lightbulb:'Idea',
    Presentation:'Aula',FileCheck2:'Evaluación',NotebookPen:'Guía',CalendarClock:'Reserva',ClipboardList:'Lista',
    BookOpenCheck:'Libro de clases',FolderOpen:'Carpeta',LibraryBig:'Biblioteca',GraduationCap:'Educación',
    BookOpen:'Libro',HeartHandshake:'Inclusión',School:'Colegio',ChartPie:'Gráfico',Eye:'Observación',Sparkles:'Inteligencia artificial'};
  let secret='',busy=false,editing=false,dragId='',offset=0,canChangePassword=false;
  const top=(title,back=false)=>`<header class="dialog-top">${back?`<button type="button" class="icon-btn" data-do="back" aria-label="Volver">${icon('ChevronLeft')}</button>`:''}<h2 id="panelTitle">${title}</h2><button class="icon-btn" type="button" data-do="close" aria-label="Cerrar administración">${icon('X')}</button></header>`;
  const message=()=>'<p id="formMsg" role="status" tabindex="-1" hidden></p>';
  const button=(action,name,symbol,cls='secondary')=>`<button type="button" class="btn ${cls}" data-do="${action}">${icon(symbol)}${name}</button>`;
  function show(html){
    panel.innerHTML=html;
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
    panel.querySelector('input:not([type=hidden]),[data-do=add],button')?.focus({preventScroll:true});
  }
  function feedback(msg,bad=false) {
    const el=$('formMsg');
    el.hidden=!msg;el.textContent=msg;el.className=bad?'error':'success';
    if(bad)el.focus();
  }
  function confirmAction(title,txt,yes) {
    const ask=$('ask');
    $('askTitle').textContent=title;$('askText').textContent=txt;$('confirm').textContent=yes;
    ask.returnValue='';ask.showModal();
    return new Promise(done=>ask.onclose=()=>done(ask.returnValue==='yes'));
  }
  async function run(task){
    if(busy)return;
    busy=true;
    const form=panel.querySelector('form');
    const btn=form?.querySelector('[type=submit]');
    const old=btn?.innerHTML;
    if(btn)btn.textContent='Procesando…';
    const box=panel.firstElementChild;
    panel.setAttribute('aria-busy','true');
    for(const el of panel.querySelectorAll('button:enabled,input:enabled,select:enabled,textarea:enabled')){
      el.dataset.temp='';el.disabled=true;
    }
    try{await task()}catch(e){feedback(e.message||'No se pudo completar la operación.',true)}
    finally{
      busy=false;panel.removeAttribute('aria-busy');
      if(panel.firstElementChild===box){
        for(const el of panel.querySelectorAll('[data-temp]')){el.disabled=false;delete el.dataset.temp}
        if(btn)btn.innerHTML=old;
      }
    }
  }
  function enter(){
    offset=0;
    if(!PortalDB.shared){manage();return}
    show(top('Acceso de administración')+`<form id="login" class="fields">
      <p>${activation?'Ingresa la clave inicial. Luego deberás crear tu clave personal antes de editar.':'Ingresa la clave de administración. Para el primer ingreso, abre Primer acceso.html desde tu carpeta privada.'}</p>
      <label>Clave de administración<input type="password" id="secret" autocomplete="current-password" maxlength="150" required></label>
      ${message()}<button class="btn" type="submit">${icon('LockKeyhole')}Ingresar</button></form>`);
    $('secret').focus();
    $('login').onsubmit=e=>{
      e.preventDefault();
      const value=$('secret').value;
      run(async()=>{
        const r=await PortalDB.login(value,activation);
        if(r.mustChange){
          if(!activation)throw new Error('Abre el archivo privado de primer acceso.');
          secret=value;password(true);return;
        }
        activation='';secret=value;canChangePassword=r.canChangePassword;useRecord(r);manage();
      });
    };
  }
  function password(initial=false){
    const help='<p>En Apps Script, abre Configuración del proyecto → Propiedades de la secuencia de comandos. Edita únicamente CLAVE_ADMIN y guarda una clave de 16 a 150 caracteres. Después vuelve a ingresar al portal.</p>';
    if(!initial&&!canChangePassword){
      show(top('Cambiar clave',true)+'<div class="fields">'+help+'<p>Para cambiarla aquí mismo, actualiza Code.gs y publica una nueva versión en la implementación existente.</p>'+button('back','Volver','ChevronLeft')+'</div>');
      return;
    }
    show(top(initial?'Crea tu clave personal':'Cambiar clave',!initial)+`<form id="passwordForm" class="fields">
      <p>${initial?'Debes cambiar la clave inicial antes de administrar el portal. Elige una frase larga y guárdala en un lugar seguro.':'La nueva clave reemplazará a la anterior para todos los administradores. Guarda tu copia en privado.'}</p>
      ${initial?'':'<label>Clave actual<input id="currentKey" type="password" autocomplete="current-password" maxlength="150" required></label>'}
      <label>Nueva clave (16 a 150 caracteres)<input id="newKey" type="password" autocomplete="new-password" minlength="16" maxlength="150" required></label>
      <label>Repite la nueva clave<input id="repeatKey" type="password" autocomplete="new-password" minlength="16" maxlength="150" required></label>
      ${message()}<button type="submit" class="btn">${icon('LockKeyhole')}Guardar nueva clave</button></form>`);
    $(initial?'newKey':'currentKey').focus();
    $('passwordForm').onsubmit=e=>{
      e.preventDefault();
      const current=initial?secret:$('currentKey').value,next=$('newKey').value;
      if(next!==$('repeatKey').value)return feedback('Las claves nuevas no coinciden.',true);
      if(next===current||next.trim()!==next||next.length<16)return feedback('Usa una clave distinta de al menos 16 caracteres, sin espacios en los extremos.',true);
      run(async()=>{
        await PortalDB.changePassword(current,next,initial?activation:'');
        if(initial){
          activation='';secret='';enter();
          feedback('Clave guardada en Google. Ingresa con tu nueva clave para administrar el portal.');
          return;
        }
        secret=next;offset=0;
        manage('Clave actualizada. Actualiza también tu copia privada. La clave anterior dejó de funcionar.');
      });
    };
  }
  function manage(msg=''){
    editing=false;
    const text=PortalDB.shared?(revision?'Los cambios se guardan en Google Sheets para toda la comunidad.':'El catálogo de Google Sheets está vacío. Publica las plataformas iniciales o importa una copia.'):'Modo local. Los cambios se guardan solo en este navegador. Exporta una copia para trasladarlos a Google Sheets.';
    show(top('Administrar portal')+`<div class="panel-content">
      <p class="context">${text}</p>${message()}
      ${PortalDB.shared?button('password','Cambiar clave','LockKeyhole'):''}
      ${PortalDB.shared&&!revision?button('seed','Publicar catálogo inicial','CloudCheck',''):''}
      <div class="toolbar">${button('add','Nueva plataforma','Plus','')}${button('cover','Portada','ImagePlus')}</div>
      <div id="records">${data.items.map((p,i)=>`<div class="record" draggable="true" data-key="${p.id}">
        <button type="button" data-do="picture" title="Cambiar imagen" aria-label="Cambiar imagen de ${esc(p.title)}" data-theme="${theme(p)}" class="mini">${p.image?`<img draggable="false" src="${esc(mediaPath(p.image))}" alt="">`:icon('ImagePlus')}</button><span class="name">${esc(p.title)}</span>
        <div class="tools">${[['up','Subir','ChevronUp',i===0],['down','Bajar','ChevronDown',i===data.items.length-1],['edit','Editar','Pencil'],['delete','Eliminar','Trash2']].map(([act,txt,svg,disabled])=>`<button class="icon-btn" data-do="${act}" title="${txt}" aria-label="${txt} ${esc(p.title)}" ${disabled?'disabled':''}>${icon(svg)}</button>`).join('')}</div>
        </div>`).join('')||'<p>Agrega una plataforma o importa una copia.</p>'}</div>
      <div class="toolbar">${button('export','Exportar copia','Download')}${button('import','Importar copia','Upload')}</div>
      <input hidden type="file" id="file" accept=".json,application/json">
      <button class="text-link" data-do="restore">${icon('RotateCcw')}Restaurar catálogo original</button>
      <p class="subtle">El catálogo es público. No incluyas datos personales de estudiantes ni enlaces con claves.</p>
      </div>`);
    $('file').onchange=importBackup;
    const list=$('records');
    list.ondragstart=e=>{dragId=e.target.closest('.record')?.dataset.key||'';e.dataTransfer.setData('text/plain',dragId)};
    list.ondragover=e=>{if(dragId)e.preventDefault()};
    list.ondrop=e=>{
      e.preventDefault();
      const key=e.target.closest('.record')?.dataset.key;
      if(dragId&&key&&key!==dragId)move(dragId,data.items.findIndex(p=>p.id===key));
      dragId='';
    };
    list.ondragend=()=>dragId='';
    feedback(msg);
    panel.scrollTop=offset;
    if(msg&&offset>140){$('formMsg').classList.add('floating');setTimeout(()=>$('formMsg')?.classList.remove('floating'),2200)}
  }
  async function commit(value,msg=''){
    const result=await PortalDB.save(value,revision,secret);
    useRecord(result);
    manage(msg||(PortalDB.shared?'Cambios guardados en Google Sheets.':'Cambios guardados en este navegador.'));
  }
  function move(id,pos){
    if(pos<0||pos>=data.items.length)return;
    const d=structuredClone(data);
    const i=d.items.findIndex(p=>p.id===id);
    if(i===-1||i===pos)return;
    d.items.splice(pos,0,d.items.splice(i,1)[0]);offset=panel.scrollTop;
    run(()=>commit(d,'Orden actualizado.'));
  }
  async function compress(file,cover){
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12000000)
      throw new Error('Selecciona una imagen JPG, PNG o WebP de hasta 12 MB.');
    let img;
    try{img=await createImageBitmap(file)}catch{throw new Error('El navegador no pudo leer la imagen. Intenta con otro archivo.')}
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    let ratio=Math.min(1,(cover?1600:760)/Math.max(img.width,img.height));
    for(let i=0;i<6;i++){
      canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
      ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--white').trim();
      ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const src=canvas.toDataURL('image/jpeg',.85);
      if(src.length<=(cover?455000:215000)){img.close();return src}
      ratio*=.75;
    }
    img.close();throw new Error('La imagen es demasiado grande.');
  }
  function imageUI(current,cover=false,defaultImage=''){
    return `<div class="field"><label for="photo">${cover?'Imagen de portada':'Imagen de la plataforma (opcional)'}</label>
      <input type="file" accept="image/jpeg,image/png,image/webp" id="photo">
      <p class="subtle">JPG, PNG o WebP de hasta 12 MB.${cover?' Se mostrará a la derecha del texto en PC y debajo en celulares.':' Para un buen encuadre, elige una foto horizontal con el tema en el centro.'}</p>
      <img class="preview" id="preview" alt="Vista previa" ${current?`src="${esc(mediaPath(current))}"`:'hidden'}>
      ${defaultImage?`<button type="button" class="text-link" id="useDefault">${icon('RotateCcw')}Usar foto predeterminada</button>`:''}
      ${current?`<label class="inline"><input type="checkbox" id="removeImage">${cover?'Volver a la ilustración de la comunidad':'Quitar imagen'}</label>`:''}
      </div>`;
  }
  function bindImage(defaultImage=''){
    let objectUrl;
    if($('useDefault'))$('useDefault').onclick=()=>{
      if(objectUrl)URL.revokeObjectURL(objectUrl);
      $('photo').value='';
      $('preview').dataset.restored=defaultImage;
      $('preview').src=mediaPath(defaultImage);$('preview').hidden=false;
      if($('removeImage'))$('removeImage').checked=false;
      $('showImage').checked=true;editing=true;
    };
    if($('removeImage'))$('removeImage').onchange=()=>{
      $('preview').hidden=$('removeImage').checked;
    };
    $('photo').onchange=()=>{
      if(objectUrl)URL.revokeObjectURL(objectUrl);
      const file=$('photo').files[0];if(!file)return;
      delete $('preview').dataset.restored;
      if($('removeImage'))$('removeImage').checked=false;
      if($('showImage'))$('showImage').checked=true;
      objectUrl=URL.createObjectURL(file);
      $('preview').src=objectUrl;$('preview').hidden=false;
      $('preview').onload=()=>URL.revokeObjectURL(objectUrl);
    };
  }
  async function getImage(prev,cover=false){
    if($('removeImage')?.checked)return '';
    const file=$('photo').files[0];
    return file?compress(file,cover):($('preview').dataset.restored||prev);
  }
  const actions=()=>`${message()}<div class="actions">${button('back','Cancelar','X')}<button class="btn" type="submit">${icon('Check')}Guardar cambios</button></div>`;
  function editCover(){
    show(top('Portada del portal',true)+`<form id="cover" class="fields">${imageUI(data.cover,true)}${actions()}</form>`);
    bindImage();
    $('cover').oninput=()=>editing=true;
    $('cover').onsubmit=e=>{
      e.preventDefault();run(async()=>{
        if(!$('photo').files.length&&!$('removeImage')?.checked)throw new Error('Selecciona una imagen para continuar.');
        await commit({...data,cover:await getImage(data.cover,true)});
      });
    };
  }
  function edit(item,focusImage=false){
    const p=item||{title:'',url:'',category:'Currículum',description:'',icon:'BookOpen',image:'',summary:'',showImage:false};
    const defaultImage=CATALOGO.items.find(entry=>entry.id===p.id)?.image||'';
    const opts=(pairs,selected)=>pairs.map(([val,label])=>`<option value="${esc(val)}" ${val===selected?'selected':''}>${esc(label)}</option>`).join('');
    show(top(item?'Editar plataforma':'Nueva plataforma',true)+`<form class="fields" id="editor">
      <label>Nombre de la plataforma<input required maxlength="100" name="title" value="${esc(p.title)}"></label>
      <label>Enlace HTTPS<input required maxlength="2000" type="url" name="url" placeholder="https://..." value="${esc(p.url)}"></label>
      <div class="pair"><label>Categoría<select name="category">${opts(PortalDB.categories.map(c=>[c,c]),p.category)}</select></label>
      <label>Ícono<select name="icon">${opts(Object.entries(icons),p.icon)}</select></label></div>
      <label>Descripción completa<textarea name="description" required rows="3" maxlength="2500">${esc(p.description)}</textarea></label>
      <label>Resumen de la tarjeta (opcional)<textarea name="summary" rows="2" maxlength="145" placeholder="Se usará el inicio de la descripción">${esc(p.summary)}</textarea></label>
      ${imageUI(p.image,false,defaultImage)}
      <label class="inline"><input type="checkbox" id="showImage" ${p.showImage?'checked':''}>Mostrar la imagen en la portada de la tarjeta</label>
      ${actions()}</form>`);
    bindImage(defaultImage);
    if(focusImage){
      $('photo').focus({preventScroll:true});
      $('photo').closest('.field').scrollIntoView({block:'center'});
    }else $('editor').elements.namedItem('title').focus({preventScroll:true});
    $('editor').oninput=()=>editing=true;
    $('editor').onsubmit=e=>{
      e.preventDefault();
      const f=new FormData(e.target);
      run(async()=>{
        const d=structuredClone(data);
        const v=Object.fromEntries([...f.entries()].map(([k,x])=>[k,x.trim()]));
        if(!v.title||!v.description)throw new Error('Escribe un nombre y una descripción.');
        if(!PortalDB.validLink(v.url))throw new Error('Escribe un enlace seguro que comience por https:// y no incluya credenciales.');
        if(!v.summary)v.summary=v.description.length>145?v.description.slice(0,142).trim()+'…':v.description;
        v.id=p.id||crypto.randomUUID();v.image=await getImage(p.image);v.showImage=!!v.image&&$('showImage').checked;
        if(item)d.items[d.items.findIndex(x=>x.id===p.id)]=v;else d.items.push(v);
        await commit(d);
      });
    };
  }
  function download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='catalogo-marina-'+new Date().toISOString().slice(0,10)+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  async function importBackup(e){
    const f=e.target.files[0];e.target.value='';if(!f)return;
    try{
      if(f.size>5000000)throw new Error('La copia supera el tamaño permitido.');
      const d=PortalDB.validate(JSON.parse(await f.text()));
      if(await confirmAction('¿Importar la copia?','Se reemplazará el catálogo actual por las '+d.items.length+' plataformas de la copia y su portada.','Importar'))run(()=>commit(d));
    }catch(error){feedback(error instanceof SyntaxError?'Elige una copia JSON válida.':error.message,true)}
  }
  async function exit(close){
    if(busy)return;
    if(editing&&!(await confirmAction('¿Descartar los cambios?','Perderás las modificaciones de este formulario.','Descartar')))return;
    editing=false;
    if(close){secret='';panel.close();panel.replaceChildren()}else manage();
  }
  panel.oncancel=e=>{e.preventDefault();exit(true)};
  panel.onclick=async e=>{
    const b=e.target.closest('button[data-do]');if(!b||busy)return;
    const id=b.closest('[data-key]')?.dataset.key;
    const p=getItem(id);
    if($('records'))offset=panel.scrollTop;
    switch(b.dataset.do){
      case 'password':password();break;
      case 'add':edit();break;
      case 'edit':edit(p);break;
      case 'picture':edit(p,true);break;
      case 'cover':editCover();break;
      case 'up':case 'down':move(id,data.items.indexOf(p)+(b.dataset.do==='up'?-1:1));break;
      case 'seed':run(()=>commit(data,'El catálogo inicial se guardó en Google Sheets.'));break;
      case 'delete':if(await confirmAction('¿Eliminar plataforma?',p.title+' dejará de aparecer en el portal.','Eliminar'))run(()=>commit({...data,items:data.items.filter(x=>x.id!==id)}));break;
      case 'restore':if(await confirmAction('¿Restaurar el catálogo?','Se reemplazarán la portada y las plataformas por la versión original de 13 accesos. Exporta una copia antes de continuar.','Restaurar'))run(()=>commit(structuredClone(CATALOGO)));break;
      case 'back':exit(false);break;
      case 'close':exit(true);break;
      case 'export':download();break;
      case 'import':$('file').click();break;
    }
  };
  $('admin').onclick=enter;
  if(activation&&PortalDB.shared)enter();
})();
