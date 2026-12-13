import { DatabaseSync } from 'node:sqlite'

export function rate(birth, day) {
  const age = Number(day.slice(0,4)) - Number(birth.slice(0,4)) - (day.slice(5) < birth.slice(5))
  return Math.max(0, age - 5) * 50
}

function check(valid) {
  if (!valid) throw new Error('Bitte Eingaben prüfen.')
}

export function ledger(file) {
  const db = new DatabaseSync(file)
  db.exec(`
    CREATE TABLE IF NOT EXISTS children(
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, birth TEXT NOT NULL, checked TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS entries(
      id INTEGER PRIMARY KEY, child INTEGER REFERENCES children(id),
      day TEXT NOT NULL, kind TEXT NOT NULL, cents INTEGER NOT NULL, note TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS weekly ON entries(child,day) WHERE kind='Taschengeld';
  `)
  const add = db.prepare('INSERT INTO entries(child,day,kind,cents,note) VALUES(?,?,?,?,?)')
  const rows = db.prepare(`
    SELECT c.id,name,birth,sum(cents) balance,
      max(CASE WHEN kind='Auszahlung' THEN day END) last
    FROM children c JOIN entries e ON c.id=e.child GROUP BY c.id ORDER BY c.id`)
  const revision = () => db.prepare('SELECT coalesce(max(id),0) rev FROM entries').get().rev

  function sync(today) {
    for (const c of db.prepare('SELECT * FROM children WHERE checked < ?').all(today)) {
      const cursor = new Date(c.checked)
      cursor.setUTCDate(cursor.getUTCDate() + ((6 - cursor.getUTCDay()) || 7))
      while (cursor.toISOString().slice(0,10) <= today) {
        const day = cursor.toISOString().slice(0,10)
        const amount = rate(c.birth,day)
        if (amount) add.run(c.id,day,'Taschengeld',amount,'')
        cursor.setUTCDate(cursor.getUTCDate()+7)
      }
      db.prepare('UPDATE children SET checked=? WHERE id=?').run(today,c.id)
    }
  }

  function book(today, action) {
    const {type,id,cents,name,birth,note=''} = action
    if (action.rev !== revision()) throw new Error('Stand geändert. Bitte neu laden.')
    if (type === 'all') {
      for (const c of rows.all()) {
        if (c.balance > 0) add.run(c.id,today,'Auszahlung',-c.balance,'')
      }
      return
    }
    check(Number.isSafeInteger(cents) && Math.abs(cents)<=99999999)
    if (type === 'new') {
      check(typeof name==='string' && name.trim() && name.length<=40)
      check(typeof birth==='string' && /^\d{4}-\d\d-\d\d$/.test(birth) && birth>='1900-01-01' &&
        birth<=today && Number.isFinite(Date.parse(birth)) && new Date(birth).toISOString().startsWith(birth))
      const child = db.prepare('INSERT INTO children(name,birth,checked) VALUES(?,?,?)').run(name.trim(),birth,today)
      add.run(child.lastInsertRowid,today,'Anfangssaldo',cents,'')
      return
    }
    const c = rows.all().find(row=>row.id===id)
    check(c && typeof note==='string' && note.length<=120)
    if (type==='pay' && cents>0) add.run(id,today,'Auszahlung',-cents,note)
    else if (type==='set' && cents!==c.balance) add.run(id,today,'Korrektur',cents-c.balance,note)
    else check(false)
  }

  return function state(today, action) {
    db.exec('BEGIN IMMEDIATE')
    try {
      sync(today)
      if (action!==undefined) book(today,action)
      const result = {
        today, rev:revision(),
        children:rows.all().map(c=>({...c,weekly:rate(c.birth,today)})),
        entries:db.prepare('SELECT * FROM entries ORDER BY day DESC,id DESC').all()
      }
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}
