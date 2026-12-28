'use strict';
const $=id=>document.getElementById(id);
const moneda=()=> $('moneda').value;
const formato=n=>new Intl.NumberFormat('es-MX',{
 style:'currency',currency:moneda()
}).format(n||0);

function fechaLocal(){
 const d=new Date();
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),
 String(d.getDate()).padStart(2,'0')].join('-');
}
$('fecha').value=fechaLocal();
folio();

function folio(force=false){
 const campo=$('folioNum');
 if(!force && campo.dataset.manual==='true') return;
 const nombre=$('destino').value.normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'')
 .replace(/[^a-zA-Z]/g,'').toUpperCase();
 const iniciales=(nombre+'XXX').slice(0,3);
 const fechaSeleccionada=$('fecha').value||fechaLocal();
 const partes=fechaSeleccionada.split('-');
 if(partes.length!==3 || partes.some(x=>!/^\d+$/.test(x))) return;
 const [anio,mes,dia]=partes;
 const hora=String(new Date().getHours()).padStart(2,'0');
 campo.value=iniciales+anio.slice(-2)+mes+dia+hora;
 campo.dataset.manual='false';
}
$('folioNum').addEventListener('input',()=>{$('folioNum').dataset.manual='true';});


let productos=[], editando=null;
function error(m){$('errorProducto').textContent=m;$('errorProducto').style.display=m?'block':'none';}
function limpiarEditor(){
 ['pDescripcion','pCodigo','pUnidad','pPrecio','pOtra'].forEach(id=>$(id).value='');
 $('pCantidad').value=1;$('pDesc').value='';$('pTasa').value='0';$('pTipo').value='porcentaje';
 $('campoOtra').hidden=true;editando=null;$('detImp').open=$('detDesc').open=false;
 $('btnAgregar').textContent='Aceptar y agregar';$('btnCancelar').hidden=true;error('');calcular();
}
function guardarProducto(){
 const v=id=>$(id).value.trim(), n=id=>Number($(id).value||0);
 const tasa=v('pTasa')==='custom'?n('pOtra'):n('pTasa');
 const item={codigo:v('pCodigo'),unidad:v('pUnidad'),descripcion:v('pDescripcion'),cantidad:n('pCantidad'),precio:n('pPrecio'),tasa,tipo:v('pTipo'),capturado:n('pDesc')};
 if(!item.descripcion)return error('Escribe la descripción del producto.');
 if(!(item.cantidad>0&&item.cantidad<=1e9))return error('La cantidad debe ser mayor que cero.');
 if(v('pPrecio')===''||!(item.precio>=0&&item.precio<=1e9))return error('Escribe un precio unitario válido.');
 if(!(tasa>=0&&tasa<=1000))return error('El impuesto debe estar entre 0 y 1000%.');
 const bruto=item.cantidad*item.precio;
 if(!(item.capturado>=0&&item.capturado<=(item.tipo==='porcentaje'?100:red(bruto))))return error('El descuento no puede ser mayor al importe.');
 if(editando===null)productos.push(item);else productos[editando]=item;
 cambios=true;limpiarEditor();$('pDescripcion').focus();
}
function editar(i){
 const p=productos[i];editando=i;
 $('pDescripcion').value=p.descripcion;$('pCodigo').value=p.codigo;$('pUnidad').value=p.unidad;
 $('pCantidad').value=p.cantidad;$('pPrecio').value=p.precio;$('pDesc').value=p.capturado||'';$('pTipo').value=p.tipo;
 const fija=['0','8','16'].includes(String(p.tasa));
 $('pTasa').value=fija?String(p.tasa):'custom';$('pOtra').value=fija?'':p.tasa;$('campoOtra').hidden=fija;$('detImp').open=p.tasa>0;$('detDesc').open=p.capturado>0;
 $('btnAgregar').textContent='Guardar cambios';$('btnCancelar').hidden=false;error('');calcular();
 $('editor').scrollIntoView({block:'start'});$('pDescripcion').focus({preventScroll:true});
}
// Eliminar pide un segundo toque para confirmar.
function eliminar(i,b){
 if(!b.dataset.ok){b.dataset.ok='1';b.textContent='Confirmar';setTimeout(()=>{delete b.dataset.ok;b.textContent='Eliminar';},3000);return;}
 productos.splice(i,1);cambios=true;
 if(editando===i)limpiarEditor();else{if(editando>i)editando--;calcular();}
}

const red=n=>Math.round((n+Number.EPSILON)*100)/100;
const num=(el,max)=>{const n=Number(el.value);return Number.isFinite(n)?Math.min(max,Math.max(0,n)):0;};
// Única fuente de cálculo para pantalla, PDF y XML.
function datosProducto(p){
 const base=red(p.cantidad*p.precio);
 const descuento=red(p.tipo==='porcentaje'?base*p.capturado/100:Math.min(base,p.capturado));
 const impuesto=red((base-descuento)*p.tasa/100);
 return {...p,base,descuento,impuesto,final:red(base-descuento+impuesto)};
}
const esRapida=()=>document.body.classList.contains('rapida');
// En versión rápida no hay impuestos ni descuentos por producto (los datos capturados se conservan).
const filasDatos=()=>productos.map(p=>datosProducto(esRapida()?{...p,tasa:0,capturado:0}:p));
function rapida(on){
 document.body.classList.toggle('rapida',on);
 $('pPrecio').labels[0].textContent=on?'Costo unitario':'Precio unitario';
 try{localStorage.setItem('kubo-rapida',on?'1':'0')}catch(e){}
 errorGlobal('');calcular();
}
let globales=[];
function totales(f){
 const t=k=>red(f.reduce((a,x)=>a+x[k],0));
 const netos=f.map(x=>red(x.base-x.descuento));
 const suma=()=>red(netos.reduce((a,x)=>a+x,0));
 let excede=false;
 const aplicar=(d,saldo)=>{
  if(d.tipo==='monto'&&d.valor>saldo)excede=true;
  return red(d.tipo==='porcentaje'?saldo*d.valor/100:Math.min(d.valor,saldo));
 };
 const lista=globales.map((d,i)=>({...d,i,importe:0}));
 // Antes de impuestos: se reparte entre los productos y se recalcula su impuesto.
 lista.filter(d=>d.momento==='antes').forEach(d=>{
  const saldo=suma(); d.importe=aplicar(d,saldo);
  if(!d.importe)return;
  const factor=(saldo-d.importe)/saldo;
  netos.forEach((n,i)=>{netos[i]=red(n*factor);});
  const mayor=netos.indexOf(Math.max(...netos));
  netos[mayor]=red(netos[mayor]+saldo-d.importe-suma());
 });
 const imp=red(f.reduce((a,x,i)=>a+red(netos[i]*x.tasa/100),0));
 let total=red(suma()+imp);
 lista.filter(d=>d.momento==='despues').forEach(d=>{d.importe=aplicar(d,total);total=red(total-d.importe);});
 return {sub:t('base'),imp,des:t('descuento'),neto:suma(),lista,total,excede};
}
const etiqueta=d=>esRapida()?(d.tipo==='porcentaje'?`Descuento (${d.valor}%)`:'Descuento'):(d.motivo||'Descuento')+(d.tipo==='porcentaje'?` (${d.valor}%)`:'')+(d.momento==='antes'?', antes de impuestos':', después de impuestos');
function agregarGlobal(){
 const d={tipo:$('dgTipo').value,valor:Number($('dgValor').value),momento:$('dgMomento').value,motivo:$('dgMotivo').value.trim()};
 const actual=totales(filasDatos()), saldo=d.momento==='antes'?actual.neto:actual.total;
 if(!(d.valor>0))return errorGlobal('Escribe un descuento mayor que cero.');
 if(d.valor>(d.tipo==='porcentaje'?100:saldo))return errorGlobal('El descuento no puede ser mayor al total.');
 if(!d.motivo&&!esRapida())return errorGlobal('Escribe el motivo del descuento.');
 globales.push(d);$('dgValor').value='';$('dgMotivo').value='';cambios=true;calcular();
}
function quitarGlobal(i){globales.splice(i,1);cambios=true;calcular();}
function errorGlobal(m){if(m)$('detGlobal').open=true;$('errorGlobal').textContent=m;$('errorGlobal').style.display=m?'block':'none';}
function vista(simple){
 document.body.classList.toggle('simple',simple);
 
 botones();calcular();
}
function desplegar(g){document.querySelectorAll(`[data-g="${g}"]`).forEach(el=>el.classList.toggle('abierto'));botones();}
function botones(){
 document.querySelectorAll('.more').forEach(b=>{
  const campos=[...document.querySelectorAll(`[data-g="${b.dataset.m}"]`)], abierto=campos[0].classList.contains('abierto');
  const datos=campos.some(c=>{const i=c.querySelector('input');return i&&i.value;});
  b.setAttribute('aria-expanded',String(abierto));
  b.textContent=(abierto?'− Ocultar ':'+ Agregar ')+b.dataset.t.toLowerCase()+(!abierto&&datos?' (con datos)':'');
 });
}
function calcular(){
 const f=filasDatos(), t=totales(f);
 const simple=document.body.classList.contains('simple');
 const th=(t,r)=>`<th${r?' class="r"':''}>${t}</th>`;
 document.querySelector('.vista thead tr').innerHTML=simple
  ?th('Cant.',1)+th('Descripción')+th('Precio unit.',1)+th('Impuesto',1)+th('Descuento',1)+th('Total',1)
  :th('Código')+th('Cantidad',1)+th('Unidad')+th('Descripción')+th('Precio unitario',1)+th('Importe',1)+th('Impuesto %',1)+th('Descuento',1)+th('Tipo')+th('Total',1)+th('Acciones');
 const rapido=esRapida();
 if(rapido)document.querySelector('.vista thead tr').innerHTML=th('Cantidad',1)+th('Descripción')+th('Monto',1);
 const acciones=i=>`<div class="btns"><button type="button" data-a="editar" data-i="${i}">Editar</button><button type="button" data-a="eliminar" data-i="${i}">Eliminar</button></div>`;
 if(rapido)$('lista').innerHTML=f.length?f.map((p,i)=>`<tr class="${i===editando?'editando':''}"><td class="r">${htmlSeguro(p.cantidad)}</td><td><div class="desc">${htmlSeguro(p.descripcion)}</div>${acciones(i)}</td><td class="r">${htmlSeguro(formato(p.final))}</td></tr>`).join('')
  :'<tr><td class="vacio" colspan="3">Sin productos o servicios capturados.</td></tr>';
 else if(simple)$('lista').innerHTML=f.length?f.map((p,i)=>`<tr class="${i===editando?'editando':''}"><td class="r">${htmlSeguro(p.cantidad)}</td><td><div class="desc">${htmlSeguro(p.descripcion||'—')}</div>${acciones(i)}</td>`
  +[p.precio,p.impuesto,p.descuento,p.final].map(v=>`<td class="r">${htmlSeguro(formato(v))}</td>`).join('')+'</tr>').join('')
  :'<tr><td class="vacio" colspan="6">Sin productos o servicios capturados.</td></tr>';
 else $('lista').innerHTML=f.length?f.map((p,i)=>`<tr class="${i===editando?'editando':''}">
 <td>${htmlSeguro(p.codigo||'—')}</td><td class="r">${htmlSeguro(p.cantidad)}</td><td>${htmlSeguro(p.unidad||'—')}</td>
 <td><div class="desc">${htmlSeguro(p.descripcion||'—')}</div></td>
 <td class="r">${htmlSeguro(formato(p.precio))}</td><td class="r">${htmlSeguro(formato(p.base))}</td>
 <td class="r">${htmlSeguro(p.tasa)}%</td><td class="r">${htmlSeguro(p.tipo==='porcentaje'?p.capturado+'%':formato(p.capturado))}</td>
 <td>${p.tipo==='porcentaje'?'Porcentaje':'Monto'}</td><td class="r"><strong>${htmlSeguro(formato(p.final))}</strong></td>
 <td><div class="btns"><button type="button" data-a="editar" data-i="${i}">Editar</button><button type="button" data-a="eliminar" data-i="${i}">Eliminar</button></div></td></tr>`).join('')
 :'<tr><td class="vacio" colspan="11">Sin productos o servicios capturados.</td></tr>';
 $('subtotal').textContent=formato(t.sub);$('impuestos').textContent=formato(t.imp);
 $('descuentos').textContent=formato(t.des);$('total').textContent=$('totalMovil').textContent=formato(t.total);
 const ths=[...document.querySelectorAll('.vista th')];
 $('lista').querySelectorAll('tr').forEach(tr=>[...tr.children].forEach((td,i)=>{if(!td.classList.contains('vacio'))td.dataset.l=ths[i]?.textContent||'';}));
 $('quickToggle').setAttribute('aria-checked',String(esRapida()));
 errorGlobal(t.excede?'Un descuento supera el total restante; se limitó al máximo.':'');
 $('letra').textContent=numeroLetra(t.total);
}

function numeroLetra(n){
 const unidades=['','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve'];
 const especiales=['diez','once','doce','trece','catorce','quince',
 'dieciséis','diecisiete','dieciocho','diecinueve','veinte',
 'veintiuno','veintidós','veintitrés','veinticuatro','veinticinco',
 'veintiséis','veintisiete','veintiocho','veintinueve'];
 const decenas=['','','','treinta','cuarenta','cincuenta','sesenta',
 'setenta','ochenta','noventa'];
 const centenas=['','ciento','doscientos','trescientos','cuatrocientos',
 'quinientos','seiscientos','setecientos','ochocientos','novecientos'];
 function grupo(x){
  if(x===0)return 'cero';
  if(x===100)return 'cien';
  let s='';
  if(x>=100){s=centenas[Math.floor(x/100)]+' ';x%=100}
  if(x<10)s+=unidades[x];
  else if(x<30)s+=especiales[x-10];
  else{s+=decenas[Math.floor(x/10)];if(x%10)s+=' y '+unidades[x%10]}
  return s.trim();
 }
 function letras(x){
  x=Math.floor(x);
  if(x===0)return 'cero';
  if(x<1000)return grupo(x);
  if(x<1000000){
   const miles=Math.floor(x/1000),resto=x%1000;
   return (miles===1?'mil':grupo(miles)+' mil')+(resto?' '+grupo(resto):'');
  }
  if(x<1000000000){
   const millones=Math.floor(x/1000000),resto=x%1000000;
   return (millones===1?'un millón':grupo(millones)+' millones')+
   (resto?' '+letras(resto):'');
  }
  return String(x);
 }
 const valor=Math.max(0,Number.isFinite(Number(n))?Number(n):0);
 const centavosTotales=Math.round(valor*100);
 const entero=Math.floor(centavosTotales/100);
 const centavos=centavosTotales%100;
 const nombres={MXN:'PESOS',USD:'DÓLARES',EUR:'EUROS'};
 const texto=letras(entero).replace(/veintiuno(?= |$)/g,'veintiún').replace(/uno(?= |$)/g,'un');
 const nombre=entero===1?{MXN:'PESO',USD:'DÓLAR',EUR:'EURO'}[moneda()]:nombres[moneda()];
 const de=entero>=1e6&&entero%1e6===0?' DE':'';
 return texto.toUpperCase()+de+' '+nombre+' '+String(centavos).padStart(2,'0')+'/100'+(moneda()==='MXN'?' M.N.':'');
}




function cargarXML(event){
 const archivo=event.target.files?.[0];
 if(!archivo)return;
 if(archivo.size>2*1024*1024){alert('El XML supera el límite de 2 MB.');event.target.value='';return;}
 const lector=new FileReader();
 lector.onload=()=>{
  try{
   const contenido=String(lector.result||'');
   if(/<!DOCTYPE|<!ENTITY/i.test(contenido))throw new Error('El XML contiene declaraciones DTD/ENTITY no permitidas.');
   const doc=new DOMParser().parseFromString(contenido,'application/xml');
   if(doc.querySelector('parsererror'))throw new Error('El archivo no contiene XML válido.');
   if(doc.documentElement?.localName!=='Cotizacion')throw new Error('El XML no corresponde al formato de KUBO INVOICE.');
   const texto=ruta=>doc.querySelector(ruta)?.textContent?.trim()??'';
   const requerido=(nodo,etiqueta)=>{if(!nodo)throw new Error('Falta el campo '+etiqueta+' en el XML.');return nodo.textContent.trim();};
   const fechaValida=v=>{
    if(!v) return true;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    const [anio,mes,dia]=v.split('-').map(Number);
    const fecha=new Date(Date.UTC(anio,mes-1,dia));
    return fecha.getUTCFullYear()===anio && fecha.getUTCMonth()===mes-1 && fecha.getUTCDate()===dia;
   };
   const empresa={
    empresa:texto('Empresa > NombreComercial'),razon:texto('Empresa > RazonSocial'),
    rfc:texto('Empresa > RFC'),telefono:texto('Empresa > Telefono'),
    extension:texto('Empresa > Extension'),correo:texto('Empresa > Correo'),
    direccion:texto('Empresa > Direccion')
   };
   const cot={
    folio:texto('DatosCotizacion > Folio'),fecha:texto('DatosCotizacion > Fecha'),
    vigencia:texto('DatosCotizacion > ValidaHasta'),moneda:texto('DatosCotizacion > Moneda'),
    origen:texto('DatosCotizacion > Elaboro'),destino:texto('DatosCotizacion > Cliente'),
    notas:texto('Notas')
   };
   const productosXML=[...doc.querySelectorAll('Productos > Producto')];
   if(cot.moneda && !['MXN','USD','EUR'].includes(cot.moneda))throw new Error('La moneda del XML no es compatible.');
   if(!fechaValida(cot.fecha)||!fechaValida(cot.vigencia))throw new Error('El XML contiene una fecha no válida.');
   if(productosXML.length>500)throw new Error('El XML supera el máximo de 500 productos.');
   const staged=productosXML.map((p,i)=>{
    const leer=t=>requerido(p.querySelector(t),`Producto ${i+1}: ${t}`);
    const cantidad=Number(leer('Cantidad')), precio=Number(leer('PrecioUnitario')), tasa=Number(leer('ImpuestoPorcentaje'));
    const descuento=Number(p.querySelector('Descuento > ValorCapturado')?.textContent?.trim()||0);
    const tipo=p.querySelector('Descuento > Tipo')?.textContent?.trim()||'porcentaje';
    if(![cantidad,precio,tasa,descuento].every(Number.isFinite)||cantidad<0||precio<0||cantidad>1e9||precio>1e9||tasa<0||tasa>1000||descuento<0||descuento>1e9)
     throw new Error(`El producto ${i+1} contiene valores numéricos no válidos.`);
    if(!['porcentaje','monto'].includes(tipo))throw new Error(`El producto ${i+1} tiene un tipo de descuento inválido.`);
    if(tipo==='porcentaje'&&descuento>100)throw new Error(`El descuento del producto ${i+1} supera el 100%.`);
    return {codigo:p.querySelector('Codigo')?.textContent??'',cantidad,unidad:p.querySelector('Unidad')?.textContent??'',
     descripcion:p.querySelector('Descripcion')?.textContent??'',precio,tasa,descuento,tipo};
   });

   // Validar todo antes de modificar el formulario.
   Object.entries(empresa).forEach(([id,v])=>$(id).value=v);
   Object.entries({folioNum:cot.folio,fecha:cot.fecha,vigencia:cot.vigencia,origen:cot.origen,destino:cot.destino,notas:cot.notas})
    .forEach(([id,v])=>$(id).value=v);
   $('moneda').value=cot.moneda||'MXN';
   $('folioNum').dataset.manual=cot.folio?'true':'false';

   productos=staged.map(({descuento,...p})=>({...p,capturado:descuento}));
   globales=[...doc.querySelectorAll('DescuentosGlobales > DescuentoGlobal')].slice(0,20).map(g=>({tipo:g.querySelector('Tipo')?.textContent==='monto'?'monto':'porcentaje',valor:Number(g.querySelector('Valor')?.textContent)||0,momento:g.querySelector('Momento')?.textContent==='antes'?'antes':'despues',motivo:(g.querySelector('Motivo')?.textContent||'').slice(0,120)})).filter(d=>d.valor>0&&(d.tipo==='monto'||d.valor<=100));
   limpiarEditor();botones();
   calcular();
   alert('Cotización cargada correctamente desde el archivo XML.');
  }catch(error){alert('No se pudo cargar el XML: '+error.message);}
  finally{event.target.value='';}
 };
 lector.onerror=()=>{alert('No se pudo leer el archivo seleccionado.');event.target.value='';};
 lector.readAsText(archivo,'UTF-8');
}

function escaparXML(valor){
 return String(valor??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,caracter=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'
 }[caracter]));
}
function numeroXML(valor){
 const n=Number(valor);
 return Number.isFinite(n)?n.toFixed(2):'0.00';
}
function exportarXML(){
 calcular();

 const empresa={
  nombre:$('empresa').value.trim(),
  razonSocial:$('razon').value.trim(),
  rfc:$('rfc').value.trim(),
  telefono:$('telefono').value.trim(),
  extension:$('extension').value.trim(),
  correo:$('correo').value.trim(),
  direccion:$('direccion').value.trim()
 };
 const cotizacion={
  folio:$('folioNum').value.trim(),
  fecha:$('fecha').value,
  validaHasta:$('vigencia').value,
  moneda:moneda(),
  elaboro:$('origen').value.trim(),
  cliente:$('destino').value.trim()
 };

 const filas=filasDatos(), {sub:subtotal,imp:impuestos,des:descuentos,lista,total}=totales(filas);
 const x=(t,v)=>`<${t}>${escaparXML(v)}</${t}>`, n=(t,v)=>`<${t}>${numeroXML(v)}</${t}>`;
 const productos=filas.map(p=>'    <Producto>'+x('Codigo',p.codigo)+`<Cantidad>${p.cantidad}</Cantidad>`+x('Unidad',p.unidad)+x('Descripcion',p.descripcion)
  +`<PrecioUnitario>${p.precio}</PrecioUnitario>`+n('ImporteBase',p.base)+`<ImpuestoPorcentaje>${p.tasa}</ImpuestoPorcentaje>`+n('ImpuestoImporte',p.impuesto)
  +'<Descuento>'+x('Tipo',p.tipo)+n('ValorCapturado',p.capturado)+n('Importe',p.descuento)+'</Descuento>'+n('ImporteFinal',p.final)+'</Producto>');

 const notas=$('notas').value.trim();
 const xml=`<?xml version="1.0" encoding="UTF-8"?>
<Cotizacion version="1.0">
  <Empresa>
    <NombreComercial>${escaparXML(empresa.nombre)}</NombreComercial>
    <RazonSocial>${escaparXML(empresa.razonSocial)}</RazonSocial>
    <RFC>${escaparXML(empresa.rfc)}</RFC>
    <Telefono>${escaparXML(empresa.telefono)}</Telefono>
    <Extension>${escaparXML(empresa.extension)}</Extension>
    <Correo>${escaparXML(empresa.correo)}</Correo>
    <Direccion>${escaparXML(empresa.direccion)}</Direccion>
  </Empresa>
  <DatosCotizacion>
    <Folio>${escaparXML(cotizacion.folio)}</Folio>
    <Fecha>${escaparXML(cotizacion.fecha)}</Fecha>
    <ValidaHasta>${escaparXML(cotizacion.validaHasta)}</ValidaHasta>
    <Moneda>${escaparXML(cotizacion.moneda)}</Moneda>
    <Elaboro>${escaparXML(cotizacion.elaboro)}</Elaboro>
    <Cliente>${escaparXML(cotizacion.cliente)}</Cliente>
  </DatosCotizacion>
  <Productos>
${productos.join('\n')}
  </Productos>
  <Totales>
    <Subtotal>${numeroXML(subtotal)}</Subtotal>
    <Impuestos>${numeroXML(impuestos)}</Impuestos>
    <Descuentos>${numeroXML(descuentos)}</Descuentos>
    <DescuentosGlobales>${lista.map(d=>`<DescuentoGlobal><Tipo>${d.tipo}</Tipo><Valor>${d.valor}</Valor><Momento>${d.momento}</Momento><Motivo>${escaparXML(d.motivo)}</Motivo><Importe>${numeroXML(d.importe)}</Importe></DescuentoGlobal>`).join('')}</DescuentosGlobales>
    <Total>${numeroXML(total)}</Total>
    <TotalConLetra>${escaparXML(numeroLetra(total))}</TotalConLetra>
  </Totales>
  <Notas>${escaparXML(notas)}</Notas>
</Cotizacion>`;

 const folioArchivo=(cotizacion.folio||'Cotizacion')
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^a-zA-Z0-9_-]+/g,'_').slice(0,80);
 const clienteArchivo=(cotizacion.cliente||'Cliente')
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^a-zA-Z0-9_-]+/g,'_').replace(/^_+|_+$/g,'');
 const nombreArchivo=`${folioArchivo}_${clienteArchivo||'Cliente'}.xml`;
 const blob=new Blob(['\uFEFF',xml],{type:'application/xml;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 const enlace=document.createElement('a');
 enlace.href=url;
 enlace.download=nombreArchivo;
 document.body.appendChild(enlace);
 enlace.click();
 enlace.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function htmlSeguro(valor){
 return String(valor??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
 }[c]));
}
function fechaBonita(valor){
 if(!valor)return '—';
 const [y,m,d]=valor.split('-');
 return `${d}/${m}/${y}`;
}
let tituloOriginalPDF=document.title;
function generarPDF(){
 if($('dgValor').value||$('dgMotivo').value.trim()){errorGlobal('Hay un descuento sin agregar. Agrégalo o borra sus campos.');$('dgValor').scrollIntoView({block:'center'});return;}
 if(editando!==null||$('pDescripcion').value.trim()){error('Hay un producto sin guardar. Agrégalo o cancela antes de generar el PDF.');if(editando===null)$('btnCancelar').hidden=false;$('editor').scrollIntoView();return;}
 prepararImpresion();
 // El título del documento se usa como nombre sugerido al guardar el PDF.
 const folioArchivo=($('folioNum').value.trim()||'Cotizacion')
  .replace(/[^a-zA-Z0-9_-]+/g,'_');
 const clienteArchivo=($('destino').value.trim()||'Cliente')
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^a-zA-Z0-9_-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,80);
 tituloOriginalPDF=document.title;
 document.title=`${folioArchivo}_${clienteArchivo||'Cliente'}`;
 // Espera al repintado para que el contenido y el título estén listos.
 prepararImpresion();document.body.classList.add('preview');scrollTo(0,0);
}
window.addEventListener('beforeprint',prepararImpresion);
window.addEventListener('afterprint',()=>{
 document.title=tituloOriginalPDF||'KUBO INVOICE';
});

const filasGlobales=m=>totales(filasDatos()).lista.filter(d=>d.momento===m).map(d=>`<div><span>${esRapida()?'':'Descuento: '}${htmlSeguro(etiqueta(d))}</span><strong>−${htmlSeguro(formato(d.importe))}</strong></div>`).join('');
function prepararImpresion(){
 if(esRapida()){
  const f=filasDatos(), dato=(t,v)=>v?`<div class="print-client-row"><b>${t}</b><span>${htmlSeguro(v)}</span></div>`:'';
  $('printSheet').innerHTML=`<div class="print-head"><div class="print-title"><h1>COTIZACIÓN</h1></div><div class="print-title"><div>No.: ${htmlSeguro($('folioNum').value.trim()||'—')}</div><div>Fecha: ${htmlSeguro(fechaBonita($('fecha').value))}</div></div></div>
  <div class="print-client">${dato('Origen',$('origen').value.trim())}${dato('Contacto',$('contacto').value.trim())}${dato('Destino',$('destino').value.trim())}</div>
  <table class="print-items"><thead><tr><th class="qty">Cantidad</th><th>Descripción</th><th class="right">Monto</th></tr></thead><tbody>${f.map(p=>`<tr><td class="qty">${htmlSeguro(p.cantidad)}</td><td>${htmlSeguro(p.descripcion)}</td><td class="right">${htmlSeguro(formato(p.final))}</td></tr>`).join('')||'<tr><td colspan="3">Sin productos o servicios capturados.</td></tr>'}</tbody></table>
  <div class="print-summary"><div><span>Subtotal</span><strong>${htmlSeguro($('subtotal').textContent)}</strong></div>${filasGlobales('antes')}${filasGlobales('despues')}<div class="grand"><span>TOTAL</span><strong>${htmlSeguro($('total').textContent)}</strong></div></div>`;
  return;
 }
 const empresa=$('empresa').value.trim()||'Empresa';
 const datosEmpresa=[
  $('razon').value.trim(),
  $('direccion').value.trim(),
  $('telefono').value.trim()+( $('extension').value.trim()?' Ext. '+$('extension').value.trim():''),
  $('correo').value.trim(),
  $('rfc').value.trim()?'RFC: '+$('rfc').value.trim():''
 ].filter(Boolean);
 const cliente=$('destino').value.trim()||'—';
 const elaboro=$('origen').value.trim()||'—';
 const folioActual=$('folioNum').value.trim()||'—';
 const fecha=fechaBonita($('fecha').value);
 const vigencia=fechaBonita($('vigencia').value);
 const monedaActual=moneda();
 const filas=[];
 filasDatos().forEach(p=>{
  filas.push('<tr>'+[p.codigo,`${p.cantidad} ${p.unidad}`,p.descripcion,formato(p.precio),formato(p.descuento),p.tasa+'%',formato(p.final)].map((v,i)=>`<td${i>2?' class="right"':''}>${htmlSeguro(v)}</td>`).join('')+'</tr>');
 });

 if(!filas.length)filas.push('<tr><td colspan="5">Sin productos o servicios capturados.</td></tr>');
 const notas=$('notas').value.trim();
 const total=$('total').textContent;
 $('printSheet').innerHTML=`
  <div class="print-head">
   <div class="print-company"><strong>${htmlSeguro(empresa)}</strong>${datosEmpresa.map(x=>`<div>${htmlSeguro(x)}</div>`).join('')}</div>
   <div class="print-title"><h1>COTIZACIÓN</h1>
    <div>No.: ${htmlSeguro(folioActual)}</div>
    <div>Fecha: ${htmlSeguro(fecha)}</div>
    ${$('vigencia').value?`<div>Válida hasta: ${htmlSeguro(vigencia)}</div>`:''}
    <div>Moneda: ${htmlSeguro(monedaActual)}</div>
   </div>
  </div>
  <div class="print-client">
   <div class="print-client-grid">
    <div class="print-client-row"><b>Cliente</b><span>${htmlSeguro(cliente)}</span></div>
    ${$('origen').value.trim()?`<div class="print-client-row"><b>Elaboró</b><span>${htmlSeguro(elaboro)}</span></div>`:''}
   </div>
  </div>
  <table class="print-items">
   <thead><tr><th>Código</th><th>Cant.</th><th>Descripción</th><th class="right">Precio unit.</th><th class="right">Descuento</th><th class="right">IVA %</th><th class="right">Total</th></tr></thead>
   <tbody>${filas.join('')}</tbody>
  </table>
  <div class="print-summary">
   <div><span>Subtotal</span><strong>${htmlSeguro($('subtotal').textContent)}</strong></div>
   <div><span>Descuentos</span><strong>${htmlSeguro($('descuentos').textContent)}</strong></div>
   ${filasGlobales('antes')}
   <div><span>Impuestos</span><strong>${htmlSeguro($('impuestos').textContent)}</strong></div>
   ${filasGlobales('despues')}
   <div class="grand"><span>TOTAL</span><strong>${htmlSeguro(total)}</strong></div>
  </div>
  <div class="print-notes"><strong>Condiciones</strong>${htmlSeguro(notas||'Sin condiciones adicionales.')}</div>
  <div class="print-signatures"><div>Firma y nombre (${htmlSeguro(empresa)})</div><div>Aceptado por el cliente</div></div>
 `;
}

function aplicarTema(tema){
 document.body.classList.toggle('dark',tema==='dark');
 $('themeToggle').setAttribute('aria-checked',String(tema==='dark'));
}
function toggleTheme(){
 const nuevo=document.body.classList.contains('dark')?'light':'dark';
 aplicarTema(nuevo);
 try{localStorage.setItem('cotizador-tema',nuevo)}catch(e){}
}
try{aplicarTema(localStorage.getItem('cotizador-tema')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))}catch(e){aplicarTema('light')}

function limpiar(){
 if(!confirm('¿Iniciar una nueva cotización? Se borrarán cliente y productos; los datos de tu empresa se conservan.'))return;
 document.querySelectorAll('#contacto,#origen,#destino,#folioNum,#fecha,#vigencia,#notas,#dgValor,#dgMotivo').forEach(el=>{
 if(el.id==='fecha')el.value=fechaLocal();
 else if(el.id==='folioNum')el.value='';
 else el.value='';
 });
 $('moneda').value='MXN';
 productos=[];globales=[];$('dgMomento').value='antes';$('dgTipo').value='porcentaje';limpiarEditor();botones();
 $('folioNum').dataset.manual='false';
 folio(true);
}
$('pTasa').addEventListener('change',e=>{$('campoOtra').hidden=e.target.value!=='custom';});
vista(true);
['empresa','notas'].forEach(id=>$(id).closest('section').classList.add('nr'));
['folioNum','vigencia','moneda','pCodigo','pUnidad','pTasa','pDesc','pTipo','dgMomento','dgMotivo'].forEach(id=>$(id).closest('.field').classList.add('nr'));
$('campoOtra').classList.add('nr');
['impuestos','descuentos'].forEach(id=>$(id).parentElement.classList.add('nr'));
document.querySelectorAll('section div.small').forEach(el=>el.classList.add('nr'));
try{rapida(localStorage.getItem('kubo-rapida')==='1')}catch(e){rapida(false)}
document.querySelectorAll('.field').forEach(f=>{const l=f.querySelector('label'),c=f.querySelector('input,select');if(l&&c)l.htmlFor=c.id;});
$('fecha').addEventListener('change',()=>{$('vigencia').min=$('fecha').value;});
$('vigencia').min=$('fecha').value;
let cambios=false;
document.querySelector('main').addEventListener('input',()=>{cambios=true;});
window.addEventListener('beforeunload',e=>{if(cambios){e.preventDefault();e.returnValue='';}});

// Eventos (sin JavaScript en línea, para una CSP estricta)
const volver=()=>document.body.classList.remove('preview');
const ACCIONES={
 volver, confirmar:()=>document.fonts.ready.then(()=>window.print()),
 rapida:()=>rapida(!esRapida()),
 tema:toggleTheme, folio:()=>folio(true), guardar:guardarProducto, cancelar:limpiarEditor,
 global:agregarGlobal, pdf:generarPDF, nueva:limpiar, exportar:exportarXML, cargar:()=>$('xmlFile').click(),
 desplegar:b=>desplegar(Number(b.dataset.i)), editar:b=>editar(Number(b.dataset.i)),
 eliminar:b=>eliminar(Number(b.dataset.i),b), quitar:b=>quitarGlobal(Number(b.dataset.i))
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)ACCIONES[b.dataset.a]?.(b);});
$('destino').addEventListener('input',()=>folio());
$('fecha').addEventListener('change',()=>folio());
$('moneda').addEventListener('change',calcular);
$('xmlFile').addEventListener('change',cargarXML);
