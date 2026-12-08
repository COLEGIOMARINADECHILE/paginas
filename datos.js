'use strict';
// La versión de prueba se guarda solo en este dispositivo. Con una URL real
// todos los cambios pasan por el servidor, incluso el primer guardado.
const PortalDB = (() => {
  const endpoint = String(window.PORTAL_URL || '').trim();
  const shared = Boolean(endpoint);
  const key = 'marina-gestion-v1:' + location.pathname.replace(/index\.html$/, '');
  const categories = ['Currículum','Convivencia','Evaluación','Administración','Recursos','Inclusión'];
  const validLink = value => {
    try {
      const u = new URL(value);
      return u.protocol === 'https:' && !u.username && !u.password && !/[\s\\]/.test(value);
    } catch {return false}
  };
  const validImage = x => typeof x === 'string' && x.length <= 460000 &&
    (!x || /^assets\/original-\d+\.jpg$/.test(x) || /^data:image\/(jpeg|webp|png);base64,[a-z0-9+/]+=*$/i.test(x)
      || (validLink(x) && new URL(x).hostname === 'images.unsplash.com'));
  function validate(data) {
    const bad = () => {throw new Error('El catálogo contiene datos incompletos o no válidos. Revisa el archivo y los enlaces HTTPS.')};
    if (!data || !Array.isArray(data.items) || data.items.length > 150 || !validImage(data.cover)) bad();
    const ids = new Set();
    const isText = (x,max) => typeof x === 'string' && x.trim() && x.length <= max;
    for(const p of data.items) {
      if(!p || !/^[a-zA-Z0-9_-]{1,60}$/.test(p.id) || ids.has(p.id) || typeof p.id !== 'string' ||
       !isText(p.title,100) || !isText(p.description,2500) || !isText(p.summary,145) ||
       !isText(p.url,2000) || !validLink(p.url) || !categories.includes(p.category) ||
       !Object.hasOwn(ICONOS,p.icon) || !validImage(p.image) || typeof p.showImage !== 'boolean') bad();
      ids.add(p.id);
    }
    // Actualiza las copias del portal anterior sin sustituir las fotos subidas por el colegio.
    if(data.items.some(p=>p.image && p.image===window.IMAGENES_ANTERIORES[p.id])){
      for(const p of data.items){
        const original=CATALOGO.items.find(x=>x.id===p.id);
        if(original && (p.image===window.IMAGENES_ANTERIORES[p.id]||p.image===original.image)){
          p.image=original.image;p.showImage=true;
        }
      }
    }
    if(JSON.stringify(data).length > 3600000) throw new Error('El catálogo supera el límite de 3,6 MB. Elimina alguna imagen o reduce su tamaño.');
    return data;
  }
  function check(record){
    if(!Number.isSafeInteger(record?.revision) || record.revision < 0) throw new Error('Versión de catálogo desconocida.');
    return {revision:record.revision,data:validate(record.revision===0 ? structuredClone(CATALOGO) : record.data)};
  }
  async function request(body){
    if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(endpoint)){
      throw new Error('La dirección de Apps Script debe terminar en /exec. Revisa config.js.');
    }
    let result;
    try {
      const response = await fetch(endpoint, {
        method:body?'POST':'GET', redirect:'follow', credentials:'omit', cache:'no-store',
        signal:AbortSignal.timeout(45000),
        ...(body ? {headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body)} : {})
      });
      if(!response.ok) throw new Error();
      result=await response.json();
    } catch {throw new Error('No se pudo confirmar la conexión con Google. Comprueba tu red y los permisos de Apps Script.')}
    if(!result.ok) throw new Error(result.error || 'Google no pudo procesar la solicitud.');
    return result;
  }
  function localRead() {
    const raw=localStorage.getItem(key);
    return check(raw?JSON.parse(raw):{revision:0});
  }
  async function load(){return shared ? check(await request()) : localRead()}
  async function login(secret,activation=''){
    if(!shared)return localRead();
    const response=await request({action:'login',secret,activation});
    if(response.mustChange===true)return {mustChange:true};
    return {...check(response),canChangePassword:response.canChangePassword===true};
  }
  async function changePassword(secret,newSecret,activation=''){
    if(!shared)throw new Error('Conecta el portal con Google para cambiar la clave.');
    const response=await request({action:activation?'activate':'changePassword',secret,newSecret,activation});
    if(response.changed!==true)throw new Error('Google no confirmó el cambio. Comprueba CLAVE_ADMIN en Apps Script.');
  }
  async function save(data,revision,secret){
    validate(data);
    if(shared){
      const out=await request({action:'save',data,revision,secret});
      if(out.revision!==revision+1) throw new Error('No se pudo verificar el guardado. Vuelve a cargar el portal.');
      return {data,revision:out.revision};
    }
    const write=()=>{
      if(localRead().revision!==revision) throw new Error('Hay cambios en otra pestaña. Recarga antes de editar.');
      const next={revision:revision+1,data};
      try { localStorage.setItem(key,JSON.stringify(next)); }
      catch {throw new Error('No hay espacio en este navegador. Exporta una copia y reduce el tamaño de las imágenes.')}
      return next;
    };
    return navigator.locks ? navigator.locks.request(key,write) : write();
  }
  return {load,login,changePassword,save,validate,validLink,shared,key,categories};
})();
