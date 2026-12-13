const $ = id => document.getElementById(id)
const dialog = document.querySelector('dialog')
const euro = n => (n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})
const date = day => day.split('-').reverse().join('.')
const safe = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;')
const balance = n => n<0 ? euro(-n)+' Vorschuss' : n===0 ? 'Ausgeglichen' : euro(n)+' offen'
let data,action

async function request(body) {
  const response=await fetch('/api',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const result=await response.json()
  if(!response.ok) throw Error(result.error)
  data=result
  render()
  $('error').textContent=''
}

async function refresh(){
  try { await request() }
  catch { $('error').textContent='Stand konnte nicht geladen werden. Bitte Verbindung prüfen und neu laden.' }
}

function render(){
  const due=data.children.reduce((sum,c)=>sum+Math.max(0,c.balance),0)
  $('total').textContent=euro(due)
  $('all').disabled=!due
  $('list').innerHTML=data.children.map(c=>`
    <article>
      <div class="row"><b>${safe(c.name)}</b><b class="${c.balance<0?'advance':''}">${euro(Math.abs(c.balance))}</b></div>
      <div class="row"><small>${euro(c.weekly)} pro Woche</small><small>${c.balance<0?'Vorschuss':c.balance?'Offen':'Ausgeglichen'}</small></div>
      <small>${c.last?'Zuletzt ausgezahlt am '+date(c.last):'Noch keine Auszahlung'}</small>
      <div class="row"><button data-set="${c.id}">Saldo ändern</button><button data-pay="${c.id}">Auszahlen</button></div>
    </article>`).join('') || '<div class="empty">Füge dein erstes Kind hinzu, um das Taschengeld zu berechnen.</div>'
  const next=new Date(data.today)
  next.setUTCDate(next.getUTCDate()+((6-next.getUTCDay())||7))
  $('next').textContent='Nächste Gutschrift am Samstag, '+date(next.toISOString().slice(0,10))
  const selected=$('filter').value
  $('filter').replaceChildren(new Option('Alle Kinder',''),...data.children.map(c=>new Option(c.name,c.id)))
  $('filter').value=selected
  journal()
}

function journal(){
  const names=new Map(data.children.map(c=>[c.id,c.name]))
  $('entries').innerHTML=data.entries.filter(e=>!$('filter').value||e.child===Number($('filter').value))
    .map(e=>`<details><summary><b>${e.cents>0?'+':''}${euro(e.cents)}</b>${safe(names.get(e.child))}<small>${date(e.day)} · ${e.kind}</small></summary>${safe(e.note)||'Keine Notiz'} · Nr. ${e.id}</details>`).join('') || '<p>Noch keine Buchungen.</p>'
}

function tab(home) {
  $('overview').hidden=!home
  $('journal').hidden=home
  $('home').setAttribute('aria-pressed',home)
  $('history').setAttribute('aria-pressed',!home)
  refresh()
}
$('home').onclick=()=>tab(true)
$('history').onclick=()=>tab(false)
$('filter').onchange=journal
$('close').onclick=()=>dialog.close()
$('list').onclick=e=>{
  const {set,pay}=e.target.dataset
  if(set||pay) openForm(set?'set':'pay',data.children.find(c=>c.id===Number(set||pay)))
}
$('add').onclick=()=>openForm('new')
$('all').onclick=()=>openForm('all')

function cents(){
  const raw=$('amount').value.trim()
  if(!/^-?\d{1,6}([.,]\d{1,2})?$/.test(raw)) return NaN
  return Math.round(Number(raw.replace(',','.'))*100)
}

function openForm(type,c){
  if(!data) return
  action={type,id:c?.id,rev:data.rev}
  $('warning').textContent=''
  $('title').textContent=({new:'Kind hinzufügen',all:'Alle auszahlen',pay:'Auszahlung',set:'Saldo ändern'})[type]+(c?' · '+c.name:'')
  $('submit').textContent=({new:'Kind speichern',all:'Auszahlung bestätigen',pay:'Auszahlung buchen',set:'Saldo speichern'})[type]
  const fields=$('fields')
  fields.innerHTML=''
  if(type==='all'){
    for(const child of data.children.filter(k=>k.balance>0)){
      const line=document.createElement('p')
      line.textContent=child.name+' · '+euro(child.balance)
      fields.append(line)
    }
    $('preview').textContent='Gesamtbetrag '+$('total').textContent
  }else{
    const initial=type==='new'?0:type==='pay'?Math.max(0,c.balance):c.balance
    fields.innerHTML=(type==='new'?`
      <label>Name<input id="name" maxlength="40" required></label>
      <label>Geburtsdatum<input id="birth" type="date" min="1900-01-01" max="${data.today}" required></label>`:
      '<p>Aktuell · '+balance(c.balance)+'</p>')+`
      <label>${type==='pay'?'Ausgezahlter Betrag':type==='new'?'Anfangssaldo heute':'Neuer Saldo'} in €
      <input id="amount" inputmode="${type==='pay'?'decimal':'text'}" required value="${(initial/100).toFixed(2).replace('.',',')}"></label>`+
      (c?'<label>Notiz (optional)<input id="note" maxlength="120"></label>':'')
    const update=()=>{
      const n=cents()
      $('preview').textContent=!Number.isFinite(n)||type==='pay'&&n<=0?'Bitte einen gültigen Betrag eingeben.':
        type==='new'?'Stand einschließlich heute. Erste Gutschrift ab dem nächsten Samstag. Minus bedeutet Vorschuss.':
        'Danach · '+balance(type==='pay'?c.balance-n:n)
    }
    $('amount').oninput=update
    $('amount').onfocus=()=>$('amount').select()
    update()
  }
  dialog.showModal()
  if(type!=='all') $(c?'amount':'name').focus()
}

document.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const body={...action}
  if(body.type!=='all') {
    body.cents=cents()
    if(body.type==='new') Object.assign(body,{name:$('name').value,birth:$('birth').value})
    else body.note=$('note').value
  }
  $('submit').disabled=true
  try { await request(body); dialog.close() }
  catch(err){ $('warning').textContent=err.message }
  finally { $('submit').disabled=false }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dialog.open) refresh()})
setInterval(()=>{if(!document.hidden&&!dialog.open) refresh()},60000)
refresh()
