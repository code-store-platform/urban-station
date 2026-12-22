// Capture de pages via Chrome sans fenêtre, piloté par le protocole DevTools (aucune dépendance).
import { spawn } from 'node:child_process'
import { writeFileSync, readFileSync } from 'node:fs'
const [, , jobsFile, profileDir] = process.argv
const jobs = JSON.parse(readFileSync(jobsFile, 'utf8'))
const PORT = 9337
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--disable-gpu',
  '--window-size=1280,900', '--lang=fr-FR', 'about:blank',
], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let ws, id = 0
const pending = new Map(), events = []
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, { res, rej })
  ws.send(JSON.stringify({ id: i, method, params, sessionId }))
})
async function connect() {
  for (let t = 0; t < 60; t++) {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()
      ws = new WebSocket(v.webSocketDebuggerUrl)
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
      ws.onmessage = (m) => {
        const d = JSON.parse(m.data)
        if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result) }
        else events.push(d)
      }
      return
    } catch { await sleep(250) }
  }
  throw new Error('Chrome injoignable')
}
const ev = async (s, expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s)).result?.value
const CLICK = (txt) => `(() => { const n = (s) => (s || '').replace(/\\s+/g, ' ').trim().toLowerCase(); const els = [...document.querySelectorAll('button, a, [role=button], summary, label')]; const t = n(${JSON.stringify(txt)}); const e = els.find((x) => n(x.innerText) === t) || els.find((x) => n(x.innerText).includes(t)); if (!e) return false; e.scrollIntoView({ block: 'center' }); e.click(); return true })()`
const FIELDS = `(() => { const lab = (e) => { const id = e.id; let l = id && document.querySelector('label[for="' + CSS.escape(id) + '"]'); if (!l) l = e.closest('label'); return ((l && l.innerText) || e.getAttribute('aria-label') || e.placeholder || '').replace(/\\s+/g, ' ').trim() }; return [...document.querySelectorAll('form')].map((f, i) => ({ form: i, action: f.getAttribute('action') || '', legend: (f.querySelector('h1,h2,h3,legend') || {}).innerText || '', rect: (() => { const r = f.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)] })(), fields: [...f.querySelectorAll('input, select, textarea')].filter((e) => e.type !== 'hidden').map((e) => ({ name: e.name || e.id, type: e.tagName === 'INPUT' ? e.type : e.tagName.toLowerCase(), required: e.required || e.getAttribute('aria-required') === 'true', label: lab(e), options: e.tagName === 'SELECT' ? [...e.options].map((o) => o.text.trim()).slice(0, 14) : undefined })), buttons: [...f.querySelectorAll('button')].map((b) => b.innerText.replace(/\\s+/g, ' ').trim()).filter(Boolean) })) })()`
try {
  await connect()
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true })
  await send('Page.enable', {}, s); await send('Runtime.enable', {}, s)
  const report = []
  for (const j of jobs) {
    const w = j.width || 1280
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: j.height || 900, deviceScaleFactor: j.scale || 1, mobile: false }, s)
    await send('Page.navigate', { url: j.url }, s)
    for (let t = 0; t < 80; t++) { await sleep(250); if (await ev(s, 'document.readyState') === 'complete') break }
    await sleep(j.wait || 1500)
    const cookie = await ev(s, CLICK('Nécessaires uniquement'))
    if (cookie) await sleep(500)
    for (const a of j.actions || []) {
      if (a.click) { const ok = await ev(s, CLICK(a.click)); if (!ok) report.push({ out: j.out, warn: 'clic introuvable : ' + a.click }) }
      if (a.js) await ev(s, a.js)
      await sleep(a.wait || 900)
    }
    const info = { out: j.out, url: await ev(s, 'location.href'), title: await ev(s, 'document.title'), cookie }
    if (j.fields) info.forms = await ev(s, FIELDS)
    info.dialogs = await ev(s, "window.__d || null")
    if (j.text) info.text = (await ev(s, `(document.querySelector('main') || document.body).innerText`)).slice(0, j.text)
    let clip
    if (j.selector) {
      const r = await ev(s, `(() => { const e = document.querySelector(${JSON.stringify(j.selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height] })()`)
      if (r) { const p = j.pad ?? 24; clip = { x: Math.max(0, r[0] - p), y: Math.max(0, r[1] - p), width: Math.min(w, r[2] + 2 * p), height: r[3] + 2 * p, scale: 1 } } else report.push({ out: j.out, warn: 'sélecteur introuvable' })
    }
    if (j.rectJs) { const r = await ev(s, j.rectJs); if (r) { const p = j.pad ?? 24; clip = { x: Math.max(0, r[0] - p), y: Math.max(0, r[1] - p), width: Math.min(w - Math.max(0, r[0] - p), r[2] + 2 * p), height: r[3] + 2 * p, scale: 1 } } else report.push({ out: j.out, warn: 'rectJs sans résultat' }) }
    if (j.clip) clip = { x: j.clip[0], y: j.clip[1], width: j.clip[2], height: j.clip[3], scale: 1 }
    if (!clip) { const m = await send('Page.getLayoutMetrics', {}, s); clip = { x: 0, y: 0, width: w, height: Math.min(Math.ceil(m.cssContentSize.height), j.maxHeight || 6000), scale: 1 } }
    const shot = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true }, s)
    writeFileSync(j.out, Buffer.from(shot.data, 'base64'))
    info.size = [Math.round(clip.width), Math.round(clip.height)]
    report.push(info)
  }
  console.log(JSON.stringify(report, null, 1))
} finally { try { ws && ws.close() } catch {} chrome.kill('SIGTERM') }
