export const labels = ['届いた', '届いていない', '人が確かめる']
export const checks = ['宛先', '資料名', '対象月', '締め日', '行き違い']
const [received, missing, review] = labels
export const date = c => '2月' + c.day + '日'
export const now = () => new Date().toISOString()
export const items = (c, state) => c.docs.filter((_, i) => c.states[i] === state)
export const kind = c => !c.previous ? '初めてのお願い' :
  c.states.includes(received) ? 'お礼と残りのお願い' : '2回目のお願い'

const greeting = c => c.name + '様、サンプル税理士事務所です。'
const openings = ['', 'いつもお世話になっております。', 'お世話になっております。', '恐れ入りますが、', 'お手数ですが、']
const endings = ['お送りいただけますか。', 'お送りいただけますでしょうか。', 'お送りください。', 'お願いいたします。']
const closings = [
  'よろしくお願いいたします。', 'どうぞよろしくお願いいたします。', 'よろしくお願いします。',
  '何卒よろしくお願いいたします。', 'お手数ですが、よろしくお願いいたします。', ''
]

function request(c) {
  const names = items(c, missing).join('・')
  if (!names || c.states.includes(review) || c.name === '商店D') return ''
  const intro = !c.previous ? '' : c.states.includes(received) ?
    '資料をお送りいただき、ありがとうございます。残りの' : '先日お願いした'
  return intro + names + 'を、当事務所の締め日である' + date(c) + 'までに'
}

export function draft(c) {
  const body = request(c)
  return body ? greeting(c) + body + endings[0] + closings[0] : ''
}

export function next(c) {
  if (c.states.includes(review)) return c.task || items(c, review).join('・') + 'の受信記録を確認する'
  if (draft(c)) return items(c, missing).join('・') + 'をお願いする'
  return '原本と受信記録を照らし合わせる'
}

export function cleanInput(value) {
  return value.replace(/[\p{Default_Ignorable_Code_Point}\p{Cf}\u2800]/gu, '').trim()
}

export function inputError(value) {
  const s = value.normalize('NFKC')
  // 日付と時刻の境目で数字の連続を切り、同じ文中の電話番号は引き続き調べる。
  const phoneText = s.replace(/(\d{4}[-./]\d{1,2}[-./]\d{1,2})\s+(?=\d{1,2}(?::\d{2}|時))/g, '$1T')
  if (/@|<\s*script|パスワード|暗証番号|秘密鍵|トークン|pass(word|wd)?\s*[:=]|password|api[ _-]?(key|キー)|token|bearer|sk[-_]|[a-z0-9_-]{24}/i.test(s) ||
      /(?:\d[\s().ー‐−-]*){10}|0\d{1,4}[-( ]\d{1,4}[-) ]\d{3,4}/.test(phoneText)) {
    return '個人情報・認証情報やスクリプトらしい入力は記録できません。'
  }
  const dates = s.replace(/\s*([年月日./-])\s*/g, '$1')
  for (const [, y, m, d] of dates.matchAll(/(?:(\d{4})[年./-])?(\d+)月(?:(\d+)(?![\d年月時:])日?)?/g)) {
    if (!validDate(y, m, d)) return '存在しない日付または月です。'
  }
  // 先頭が4桁なら年月または年月日、それ以外は月日として読む。
  for (const [, first, second, day] of dates.matchAll(/(\d+)[./-](\d+)(?:[./-](\d+))?/g)) {
    const valid = first.length === 4
      ? validDate(first, second, day)
      : day === undefined && validDate(undefined, first, second)
    if (!valid) return '日付を確認してください。'
  }
}

function validDate(year = 2027, month, day = 1) {
  return +month >= 1 && +month <= 12 && +day >= 1 && +day <= new Date(+year, +month, 0).getDate()
}

// 宛名と依頼の対象を照合し、自由記述による別の依頼や税務回答を避ける。
export function letterError(c, text) {
  text = text.normalize('NFKC').replace(/\s/g, '')
  const names = items(c, missing).join('・')
  if (!draft(c) || !text.startsWith(c.name + '様') || /工房|商店/.test(text.slice(c.name.length)))
    return '宛先を確認してください。ほかの顧問先は書けません。'
  if (!text.includes(names)) return '届いていない資料名と対象月を下書きどおりに入れてください。'
  if (!text.includes(date(c))) return '事務所の締め日を確認してください。'

  // 資料名を列挙して除外せず、現在の下書きから作れる文だけを記録する。
  const body = text.replace('2027年' + date(c), date(c))
  for (const opening of openings) {
    const prefix = greeting(c) + opening + request(c)
    if (!body.startsWith(prefix)) continue
    const tail = body.slice(prefix.length)
    if (endings.some(end => closings.some(close => tail === end + close))) return
  }
  return '対象外の資料や文言は追加できません。下書きの結びを「どうぞよろしくお願いいたします。」などに直せます。'
}

export function change(c, states, actor, reason) {
  const changed = states.some((s, i) => s !== c.states[i])
  const detail = states.map((s, i) => c.docs[i] + '：' + c.states[i] + ' → ' + s).join('、')
  c.log.unshift({日時:now(), 記録者:actor, 内容:reason + '（' + detail + '）'})
  c.states = states
  if (changed && c.decision && c.decision.判断 !== '送ってよい') {
    c.decision.最終の文 = ''
    c.decision.確認項目 = []
  }
  if (changed && c.decision?.判断 === '送ってよい') {
    c.log.unshift({日時:now(), 記録者:'コード（入力の変更）', 内容:'区分が変わったため「送ってよい」を解除。再確認してください。'})
    c.decision = null
  }
}

const notice = '架空のデータで確かめた記録で、資料がそろったことを示すものではない'

export function report(cases) {
  return {注意:notice, 版:'直した形', 確定日時:now(), 記録:cases.map(c => ({
    顧問先:c.name, 事務所の締め日:'2027年' + date(c),
    区分:Object.fromEntries(c.docs.map((doc, i) => [doc, c.states[i]])),
    受信ファイル:c.inbox, 返事:c.mail, ...c.decision,
    税理士へ回す:c.question || '', 残件:[
      ...items(c, missing).map(d => d + 'の受領確認'),
      ...(c.states.includes(review) ? [next(c)] : []),
      ...(c.question ? ['税理士の回答待ち'] : []),
      ...(c.decision.判断 === '保留' ? ['判断の見直し'] : [])
    ], 履歴:c.log
  }))}
}

export function serialize(data, format) {
  let body = JSON.stringify(data, null, 2)
  if (format === 'csv') {
    const quote = value => {
      const s = typeof value === 'string' ? value : JSON.stringify(value)
      return '"' + (/^[=+@-]/.test(s.normalize('NFKC').trim()) ? "'" : '') + s.replaceAll('"', '""') + '"'
    }
    const rows = [[notice], ['版','確定日時', ...Object.keys(data.記録[0])],
      ...data.記録.map(row => [data.版, data.確定日時, ...Object.values(row)])]
    body = '\ufeff' + rows.map(row => row.map(quote).join(',')).join('\r\n')
  }
  return body
}
