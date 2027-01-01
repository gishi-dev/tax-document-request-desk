import { labels, checks, date, now, items, draft, next, kind, cleanInput, inputError, letterError, change, report, serialize } from './records.js'

const $ = s => document.querySelector(s)
const article = $('article')
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const value = id => cleanInput($(id).value)
const tag = s => `<span class="tag s${labels.indexOf(s)}">${s}</span>`
const status = c => c.decision?.判断 || '未記録'
const views = ['顧問先一覧','個別確認','最初の形と比較','確定・書き出し']
let cases, original, final
let index = 2
let view = 0

$('#load').onclick = async () => {
  $('#load').disabled = true
  original = await (await fetch('cases.json')).json()
  cases = structuredClone(original).map(c => ({...c, inbox:Object.keys(c.files), mail:c.reply, log:[]}))
  render()
}

function render(page = view) {
  article.querySelectorAll("a[download]").forEach(a => URL.revokeObjectURL(a.href))
  view = page
  $('nav').innerHTML = views.map((name,i) => `<button data-page="${i}" aria-pressed="${view === i}">${name}</button>`).join('')
  article.innerHTML = [overview, detail, compare, finish][view](cases[index])
  if (view === 3 && final) {
    for (const link of article.querySelectorAll("a[download]")) {
      const format = link.dataset.format
      const body = serialize(final, format)
      const type = format === "csv" ? "text/csv" : "application/json"
      link.href = URL.createObjectURL(new Blob([body], {type}))
      link.nextElementSibling.querySelector("pre").textContent = body
    }
  }
  window.scrollTo(0,0)
}

function overview() {
  return `<div class="stats">${labels.map(s => `<div>${tag(s)}<b>${cases.flatMap(c => items(c,s)).length} 点</b></div>`).join('')}
    <div>お願いの文<b>${cases.filter(draft).length} 通</b></div></div>
    <section><h2>顧問先一覧　<small>直した形 ／ 7件・10点</small></h2><div class="scroll">
    <table><thead><tr><th>顧問先</th>${labels.map(s => `<th>${s}</th>`).join('')}<th>次にすること</th><th>判断</th></tr></thead>
    <tbody>${cases.map((c,i) => `<tr><td><button data-client="${i}">${c.name}　›</button></td>
    ${labels.map(s => `<td>${items(c,s).length ? tagCount(c,s) : '—'}</td>`).join('')}
    <td>${next(c)}${c.question ? ' ／ 税理士へ回す' : ''}</td><td>${status(c)}</td></tr>`).join('')}</tbody></table></div></section>`
}

function tagCount(c,s) {
  return `<b class="tag s${labels.indexOf(s)}">${items(c,s).length} 点</b>`
}

function compare() {
  return `<section><h2>最初の形と直した形　<small>読み込み時の比較専用・記録不可</small></h2>
    <div class="pair"><div class="paper"><h3>最初の形　6通</h3>全件をまとめ、区分と文を一度に作成</div>
    <div class="paper green"><h3>直した形　4通</h3>顧問先ごとに整理し、事務所での確認を優先</div></div>
    ${original.filter(c => c.early).map(c => `<h3>${c.name}　<small>${c.reply}</small></h3>
    <div class="pair"><div class="paper">${c.early}</div><div class="paper green">依頼せず、${c.task}。</div></div>`).join('')}
    <p>どちらも届いた分は頼み直さず、商店Dの「該当なし」も催促しません。</p>
    <button data-page="1">直した形で確認する</button></section>`
}

function evidence(c) {
  const files = {...c.files, ...c.archive}
  if (c.later) files[c.later.file] = c.later.content
  return `<h2>受信記録と原本</h2><p>${esc(c.mail) || '返事なし'}</p>
    ${c.question ? `<p class="warning">税理士へ回す　${c.question}</p>` : ''}
    ${c.inbox.map(f => Object.hasOwn(files, f) ? `<button data-file="${esc(f)}">${esc(f)}</button>` : esc(f) + '（原本なし）').join(' ')}
    ${c.archive ? '<button data-file="先月の保存先 / 仕入請求書.pdf">保存先を探す</button>' : ''}
    ${c.open ? `<div class="paper"><strong>${esc(c.open)}</strong><br>資料名 ｜ 対象月 ｜ 発行元<br>${files[c.open].split('｜').join('　｜　')}</div>` : ''}
    ${c.later && !c.inbox.includes(c.later.file) ? '<p><button id="later">後から届いた口座明細12月.pdfを追加</button></p>' : ''}
    <details><summary>受信記録を追加・修正</summary>
    <p>空欄の項目は変更しません。削除するときは現在の記録を写してから消してください。ファイル名は1行に1件ずつ入力します。</p>
    <button id="copyMail">現在の記録を写す</button>
    <label>ファイル名一覧<textarea id="files"></textarea></label><label>返事<textarea id="reply"></textarea></label>
    <button id="apply">受信記録を反映</button><output></output></details>`
}

function detail(c) {
  return `<div class="clients">${cases.map((row,i) => `<button aria-pressed="${index === i}" data-client="${i}">${row.name}</button>`).join('')}</div>
    <div class="bar"><h2>${c.name}　<small>前回の依頼${c.previous ? 'あり' : 'なし'}　／　事務所の締め日 2027年${date(c)}（申告期限ではありません）</small></h2>${tag(status(c))}</div>
    <div class="pair"><section>${evidence(c)}
    <h3>事務所が決めた資料</h3>
    ${c.docs.map((d,i) => `<div class="row">${d}${tag(c.states[i])}</div>`).join('')}
    <details><summary>区分を直す</summary>
    ${c.docs.map((d,i) => `<label class="row">${d}<select class="state">${labels.map(s => `<option ${s === c.states[i] ? 'selected' : ''}>${s}</option>`).join('')}</select></label>`).join('')}
    <label>直す理由<input id="why"></label><button id="correct">区分を反映</button><output></output></details>
    <div class="paper green"><strong>次にすること</strong><br>${next(c)}</div>
    ${draft(c) ? `<h3>お願いの下書き　<small>${kind(c)}</small></h3>${draft(c)}` : '<p>お願いの文はありません。</p>'}
    </section><section>${decisionForm(c)}<h3>判断と変更の履歴</h3>
    ${c.log.map(l => `<div class="entry"><small>${l.記録者}　${new Date(l.日時).toLocaleString('ja-JP')}</small><br>${esc(l.内容)}</div>`).join('') || '未記録'}</section></div>`
}

function decisionForm(c) {
  if (c.decision) return `<h2>記録した判断　${status(c)}</h2>${esc(c.decision.最終の文)}
    <p>${esc(c.decision.理由)}（${c.decision.確認者 || '確認者未記録'}）</p><button id="redo">判断を見直す</button>`
  return `<h2>担当者の確認</h2>
    ${draft(c) ? `<button id="copy">下書きを写す</button>
    <label>直した文<textarea id="letter" rows="5"></textarea></label>
    <small>「送ってよい」には、文と次の5項目、確認した人が必要です。</small>
    <div class="checks">${checks.map(s => `<label><input type="checkbox">${s}</label>`).join('')}</div>` : ''}
    <label>確認した人<select id="role"><option></option><option>担当者</option><option>税理士</option></select></label>
    <label>判断の理由（必須）<input id="reason"></label>
    <div class="actions">${draft(c) ? '<button class="main" data-choice>送ってよい</button>' : ''}
    <button data-choice>保留</button><button data-choice>送らない</button></div><output></output>`
}

function finish() {
  const pending = cases.filter(c => !c.decision)
  return `<section><h2>判断の確定　<small>直した形</small></h2>
    <p>7件中 ${7-pending.length} 件を記録しました。保留や確認中の資料も残件として残します。</p>
    <p>架空のデータで確かめた記録で、資料がそろったことを示すものではありません。</p>
    ${final ? '<strong>確定済み</strong>　<a download="request-desk.json" data-format="json">JSONを書き出す</a><details><summary>JSONの内容</summary><pre></pre></details><a download="request-desk.csv" data-format="csv">CSVを書き出す</a><details><summary>CSVの内容</summary><pre></pre></details>' :
      '<button class="main" id="finish">全件を確定</button><div id="missing" role="alert"></div>'}
    </section>`
}

function warn(button, message) {
  const output = button.closest('details, section').querySelector(':scope > output')
  clearTimeout(output.timer)
  output.textContent = message
  output.timer = setTimeout(() => { output.textContent = '' }, 5000)
}

function receive(c, inbox, mail, button) {
  const error = inputError(inbox.join('\n') + '\n' + mail)
  if (error) return warn(button, error)
  const same = files => files.length === inbox.length && files.every(f => inbox.includes(f))
  if (same(c.inbox) && mail === c.mail) return warn(button, '変更はありません。')
  const base = original[index]
  const files = Object.keys(base.files)
  let states = c.docs.map(() => labels[2])
  let source = '用意した案なし。人が確認'
  const initial = mail === base.reply && same(files)
  if (initial) {
    states = base.states
    source = '読み込み時の案を再生'
  } else if (c.later && mail === base.reply && same([...files, c.later.file])) {
    states = c.later.states
    source = '追加受信の案を再生'
  }
  c.task = initial ? base.task : undefined
  c.question = base.question && mail.includes(base.question) ? base.question : undefined
  c.inbox = inbox
  c.mail = mail
  c.open = null
  change(c, states, 'コード（入力の変更）', source + '：' + inbox.join('、') + ' ／ ' + mail)
  final = null
  render()
}

function decide(c, button) {
  const choice = button.textContent
  const reason = value('#reason')
  const role = value('#role')
  const text = $('#letter') ? value('#letter') : ''
  const checked = checks.filter((_,i) => document.querySelectorAll('.checks input')[i]?.checked)
  const error = inputError(reason) || inputError(text) || (text && letterError(c,text))
  if (error) return warn(button, error)
  if (!reason) return warn(button, '判断の理由を入力してください。')
  if (choice === '送ってよい' && (!role || !text || checked.length !== checks.length))
    return warn(button, '直した文、確認した人、5項目の印が必要です。')
  const time = now()
  c.decision = {判断:choice, 理由:reason, 確認者:role || '未記録', 日時:time, 最終の文:text, 確認項目:checked}
  c.log.unshift({日時:time, 記録者:role || '担当者', 内容:choice + '：' + reason})
  final = null
  render()
}

document.addEventListener('click', event => {
  const b = event.target.closest('button')
  if (!b || !cases || !b.isConnected) return
  const {page, client, file, choice} = b.dataset
  if (page !== undefined) return render(+page)
  if (client !== undefined) {
    index = +client
    return render(1)
  }
  if (view === 3) {
    if (b.id !== 'finish') return
    if (cases.some(c => !c.decision)) {
      $('#missing').innerHTML = '<h3>判断が未記録のため確定できません</h3>' + cases.map((c,i) =>
        c.decision ? '' : `<div class="row"><button data-client="${i}">${c.name}　›</button>判断と理由が未記録　／　${next(c)}</div>`).join('')
      return
    }
    final = report(cases)
    return render()
  }
  if (view !== 1) return
  const c = cases[index]
  if (file) {
    c.open = file
    return render()
  }
  if (choice !== undefined && !c.decision) return decide(c,b)
  switch (b.id) {
    case 'copyMail':
      $('#files').value = c.inbox.join('\n')
      $('#reply').value = c.mail
      $('#apply').dataset.copied = 'true'
      return
    case 'apply': {
      const copied = b.dataset.copied === 'true'
      const field = (id, current) => value(id) || (copied ? '' : current)
      const names = field('#files', c.inbox.join('\n'))
      const inbox = [...new Set(names.split('\n').map(f => f.trim()).filter(Boolean))]
      return receive(c, inbox, field('#reply', c.mail), b)
    }
    case 'later':
      return receive(c, [...c.inbox, c.later.file], c.mail, b)
    case 'correct': {
      const states = [...document.querySelectorAll('.state')].map(el => el.value)
      if (states.every((s,i) => s === c.states[i])) return warn(b, '変更はありません。')
      const why = value('#why')
      const error = inputError(why)
      if (error || !why) return warn(b, error || '直す理由を入力してください。')
      change(c, states, '担当者', why)
      final = null
      return render()
    }
    case 'copy':
      $('#letter').value = draft(c)
      document.querySelectorAll('.checks input').forEach(el => { el.checked = false })
      return
    case 'redo':
      c.log.unshift({日時:now(), 記録者:'担当者', 内容:status(c) + 'を見直し'})
      c.decision = null
      final = null
      return render()
  }
})

document.addEventListener('input', event => {
  if (event.target.id === 'letter') document.querySelectorAll('.checks input').forEach(el => { el.checked = false })
})
