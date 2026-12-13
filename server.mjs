import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { ledger } from './ledger.mjs'

const state = ledger(process.env.DB || 'data.sqlite')
const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'})
const files = {'/':['index.html','text/html'], '/style.css':['style.css','text/css'], '/app.js':['app.js','text/javascript']}
const password = process.env.PASSWORD
createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  if (password && req.headers.authorization !== 'Basic '+Buffer.from('admin:'+password).toString('base64')) {
    return res.writeHead(401,{'WWW-Authenticate':'Basic realm="Taschengeld", charset="UTF-8"'}).end()
  }
  if (req.method==='GET' && Object.hasOwn(files,req.url)) {
    const [file,mime]=files[req.url]
    return res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'}).end(readFileSync(file))
  }
  if (req.url!=='/api') return res.writeHead(404).end()
  if (req.headers['sec-fetch-site']==='cross-site') return res.writeHead(403).end()
  res.setHeader('Content-Type','application/json')
  try {
    let action
    if (req.method==='POST' && req.headers['content-type']==='application/json') {
      let body=''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body+=chunk
        if(body.length>4096) return res.writeHead(413).end()
      }
      action=JSON.parse(body)
      if(!action) return res.writeHead(400).end()
    } else if(req.method!=='GET') return res.writeHead(405).end()
    res.end(JSON.stringify(state(day.format(new Date()),action)))
  } catch(e) {
    const known=['Bitte Eingaben prüfen.','Stand geändert. Bitte neu laden.'].includes(e.message)
    if(!known) console.error(e.message)
    res.writeHead(known?400:500).end(JSON.stringify({error:known?e.message:'Buchung fehlgeschlagen. Bitte neu laden.'}))
  }
}).listen(Number(process.env.PORT||8080))
