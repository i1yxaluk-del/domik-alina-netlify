import { createClient } from '@supabase/supabase-js'
import { jwtVerify, SignJWT } from 'jose'
import bcrypt from 'bcryptjs'
import parseMultipart from 'parse-multipart-data'

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'domik-netlify-secret-2026')
const BUCKET = 'uploads'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
}

function ok(data, status = 200) {
  return { statusCode: status, headers: { ...CORS, 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}
function err(msg, status = 400) {
  return { statusCode: status, headers: { ...CORS, 'Content-Type': 'application/json' }, body: JSON.stringify({ detail: msg }) }
}

async function auth(headers) {
  const h = headers?.authorization || headers?.Authorization || ''
  const m = h.match(/^Bearer (.+)$/)
  if (!m) throw 401
  try {
    const { payload } = await jwtVerify(m[1], JWT_SECRET)
    return payload.login
  } catch { throw 401 }
}

function body(event) {
  if (!event.body) return {}
  try { return JSON.parse(event.body) } catch { return {} }
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

// ── Auth ──

async function login(b) {
  if (!b.login || !b.password) return err('login и password обязательны')
  const { data: rows } = await supabase.from('users').select('password_hash').eq('email', b.login)
  if (!rows || !rows.length) return err('Неверный логин или пароль', 401)
  if (!(await bcrypt.compare(b.password, rows[0].password_hash))) return err('Неверный логин или пароль', 401)
  const token = await new SignJWT({ login: b.login }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('7d').sign(JWT_SECRET)
  return ok({ token })
}

async function changePassword(b, login) {
  if (!b.current_password || !b.new_password) return err('current_password и new_password обязательны')
  if (b.new_password.length < 6) return err('Пароль минимум 6 символов')
  const { data: rows } = await supabase.from('users').select('password_hash').eq('email', login)
  if (!rows || !rows.length) return err('Пользователь не найден', 404)
  if (!(await bcrypt.compare(b.current_password, rows[0].password_hash))) return err('Неверный текущий пароль', 401)
  const hash = await bcrypt.hash(b.new_password, 10)
  await supabase.from('users').update({ password_hash: hash }).eq('email', login)
  return ok({ ok: true })
}

// ── Content ──

async function getContent() {
  const { data } = await supabase.from('landing_content').select('key, value')
  const result = {}
  for (const r of (data || [])) result[r.key] = r.value
  return ok(result)
}

async function updateContent(items, user) {
  if (!Array.isArray(items)) return err('Ожидается массив items')
  for (const item of items) {
    if (!item.key || item.value === undefined) continue
    const { error } = await supabase.from('landing_content').upsert({ key: item.key, value: String(item.value) }, { onConflict: 'key' })
    if (error) console.error('upsert error:', error)
  }
  return ok({ updated: items.length })
}

// ── Leads ──

async function createLead(b) {
  if (!b.name || !b.phone) return err('name и phone обязательны')
  const { data: bk } = await supabase.from('landing_content').select('value').eq('key', 'bookings.open')
  const open = bk && bk.length ? bk[0].value !== 'false' : true
  if (!open) return err('Приём заявок закрыт', 403)
  if (b.date_from && b.date_to) {
    const { data: blocked } = await supabase.from('blocked_dates').select('day').gte('day', b.date_from).lte('day', b.date_to)
    if (blocked && blocked.length) return err('Выбранные даты недоступны')
  }
  const { data } = await supabase.from('leads').insert({
    name: b.name, phone: b.phone, email: b.email || null,
    guests: b.guests || null, date_from: b.date_from || null,
    date_to: b.date_to || null, message: b.message || null
  }).select('id')
  return ok({ id: data?.[0]?.id }, 201)
}

async function listLeads(user) {
  const { data } = await supabase.from('leads').select('*').order('created_at', { ascending: false })
  return ok(data || [])
}

async function patchLead(id, b, user) {
  if (b.status) await supabase.from('leads').update({ status: b.status }).eq('id', id)
  return ok({ ok: true })
}

async function deleteLead(id, user) {
  await supabase.from('leads').delete().eq('id', id)
  return ok({ ok: true })
}

// ── Calendar ──

async function calendarPublic() {
  const { data: blocked } = await supabase.from('blocked_dates').select('day, note')
  const { data: bk } = await supabase.from('landing_content').select('value').eq('key', 'bookings.open')
  const { data: msg } = await supabase.from('landing_content').select('value').eq('key', 'bookings.closed_message')
  const dates = (blocked || []).map(r => r.day)
  return {
    bookings_open: bk && bk.length ? bk[0].value !== 'false' : true,
    closed_message: msg && msg.length ? msg[0].value : '',
    unavailable_dates: dates,
    blocked_dates: dates,
    occupied_dates: [],
    today: today(),
  }
}

async function calendarAdmin(user) {
  const data = await calendarPublic()
  const { data: blocked } = await supabase.from('blocked_dates').select('day, note')
  data.dates = (blocked || []).map(r => ({ date: r.day, note: r.note, source: 'manual' }))
  return data
}

async function blockDay(b, user) {
  if (!b.day) return err('day обязательен')
  await supabase.from('blocked_dates').upsert({ day: b.day, note: b.note || null }, { onConflict: 'day' })
  return ok({ ok: true })
}

async function blockRange(b, user) {
  if (!b.date_from || !b.date_to) return err('date_from и date_to обязательны')
  const cur = new Date(b.date_from)
  const end = new Date(b.date_to)
  const rows = []
  while (cur <= end) {
    rows.push({ day: cur.toISOString().slice(0, 10), note: b.note || null })
    cur.setDate(cur.getDate() + 1)
  }
  for (const r of rows) {
    await supabase.from('blocked_dates').upsert(r, { onConflict: 'day' })
  }
  return ok({ ok: true })
}

async function unblockDays(b, user) {
  if (!Array.isArray(b.days)) return err('days — массив')
  for (const d of b.days) await supabase.from('blocked_dates').delete().eq('day', d)
  return ok({ ok: true })
}

async function bookingsMode(b, user) {
  await supabase.from('landing_content').upsert({ key: 'bookings.open', value: String(b.open) }, { onConflict: 'key' })
  if (b.closed_message) {
    await supabase.from('landing_content').upsert({ key: 'bookings.closed_message', value: b.closed_message }, { onConflict: 'key' })
  }
  return ok({ ok: true })
}

// ── Uploads (Supabase Storage) ──

const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif'])
const MIME_MAP = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' }

function safeScope(s) {
  return String(s || 'general').toLowerCase().replace(/[^a-z0-9_-]/g, '').replace(/^-|-$/g, '') || 'general'
}

async function uploadFile(event, user) {
  const ct = event.headers['content-type'] || event.headers['Content-Type'] || ''
  if (!ct.includes('multipart')) return err('Ожидается multipart/form-data')
  const boundary = parseMultipart.getBoundary(ct)
  if (!boundary) return err('Не найден boundary')
  const buf = Buffer.from(event.body, event.isBase64Encoded ? 'base64' : 'utf8')
  const parts = parseMultipart.parse(buf, boundary)
  const filePart = parts.find(p => p.filename)
  if (!filePart) return err('Файл не найден')
  const ext = (filePart.filename.match(/\.[^.]+$/) || [''])[0].toLowerCase()
  if (!ALLOWED_EXT.has(ext)) return err('Неподдерживаемый тип файла')
  if (filePart.data.length > 12 * 1024 * 1024) return err('Файл слишком большой (макс 12 МБ)')
  const scope = safeScope(event.queryStringParameters?.scope || 'general')
  const name = Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + ext
  const path = `${scope}/${name}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, filePart.data, { contentType: MIME_MAP[ext] || 'application/octet-stream', upsert: false })
  if (error) return err('Ошибка загрузки: ' + error.message, 500)
  const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return ok({ url: urlData.publicUrl })
}

async function serveUpload(scope, filename) {
  const path = `${safeScope(scope)}/${filename}`
  const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return { statusCode: 302, headers: { ...CORS, Location: urlData.publicUrl }, body: '' }
}

async function deleteUpload(scope, filename, user) {
  const path = `${safeScope(scope)}/${filename}`
  try { await supabase.storage.from(BUCKET).remove([path]) } catch {}
  return ok({ ok: true })
}

// ── Setup (seed if empty) ──

async function setup() {
  const { data: rows } = await supabase.from('users').select('id', { count: 'exact', head: true })
  if (rows && rows.length > 0) return err('База уже инициализирована', 403)
  const hash = await bcrypt.hash('Alina-7M8q-2026', 10)
  await supabase.from('users').insert({ email: 'admin', password_hash: hash, is_admin: true })
  const defaults = [
    ['hero.title', 'Гостевой дом «АЛиНА»'],
    ['hero.subtitle', 'Приглашаем Вас отдохнуть в посёлке Кучугуры: песчаный берег, ласковое тёплое море, тихий двор, бассейн и 5 комфортных номеров с удобствами.'],
    ['hero.cta', 'Забронировать отдых'],
    ['about.title', 'Отдых у тёплого Азовского моря'],
    ['about.text', 'Приглашаем Вас отдохнуть в посёлке Кучугуры в гостевом доме «АЛиНА». До песчаного пляжа около 400 метров — примерно 10 минут спокойной прогулки. Рядом нет шумных заведений, зато рядом магазины, столовые, кафе, рынок, аптека, банкомат, парки и аттракционы.'],
    ['rooms.title', '5 комфортных номеров'],
    ['rooms.text', 'Номера с удобствами: душ/туалет, телевизор, кондиционер или сплит-система. Возле каждого номера — своя обеденная зона.'],
    ['amenities.title', 'Что есть для гостей'],
    ['amenities.items', '400 м до пляжа;Песчаный берег;Автостоянка;Бассейн;Интернет в номерах;Телевизоры;Детская площадка;Беседка с мангалом;Можно с детьми любого возраста;Гладильная доска и утюг;Общая кухня;Стирка платно;Прокат коляски платно;Трансфер;Грязевой лечебный вулкан рядом;Минеральные источники рядом'],
    ['gallery.title', 'Фото гостевого дома'],
    ['location.title', 'Кучугуры, Азовское море'],
    ['location.address', 'ул. Рабочая, 38, Кучугуры, Краснодарский край'],
    ['location.note', 'Песчаный берег, ласковое тёплое море, рядом грязевой лечебный вулкан и минеральные источники.'],
    ['contacts.title', 'Связаться и забронировать'],
    ['contacts.owner_name', 'Лукьянченко Александр Викторович'],
    ['contacts.owner_role', 'Александр, руководитель гостевого дома'],
    ['contacts.phone', '+7 918 212-96-01'],
    ['contacts.vk', 'https://vk.com/gostevoy_domalina'],
    ['contacts.vk_personal', 'https://vk.ru/id135593764'],
    ['contacts.owner_photo', '/media/owner/01.png'],
    ['media.settings', '{}'],
    ['bookings.open', 'true'],
    ['bookings.closed_message', 'В настоящее время мы не принимаем гостей. Пожалуйста, попробуйте позже или свяжитесь по телефону.'],
    ['footer.note', '© Гостевой дом «Алина». Кучугуры, Азовское море.'],
  ]
  for (const [key, value] of defaults) {
    await supabase.from('landing_content').upsert({ key, value }, { onConflict: 'key' })
  }
  return ok({ ok: true, message: 'База инициализирована. Админ: admin / Alina-7M8q-2026' })
}

// ── Router ──

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: CORS, body: '' }

  try {
    const raw = event.path.replace('/.netlify/functions/api', '').replace('/api', '') || '/'
    const path = raw.replace(/\/+$/, '') || '/'
    const method = event.httpMethod

    if (path === '/auth/login' && method === 'POST') return await login(body(event))
    if (path === '/auth/password' && method === 'PUT') {
      const user = await auth(event.headers); return await changePassword(body(event), user)
    }
    if (path === '/content' && method === 'GET') return await getContent()
    if (path === '/content' && method === 'PUT') {
      const user = await auth(event.headers); return await updateContent(body(event).items, user)
    }
    if (path === '/leads' && method === 'GET') {
      const user = await auth(event.headers); return await listLeads(user)
    }
    if (path === '/leads' && method === 'POST') return await createLead(body(event))
    if (path.match(/^\/leads\/\d+$/) && method === 'PATCH') {
      const user = await auth(event.headers); return await patchLead(path.split('/')[2], body(event), user)
    }
    if (path.match(/^\/leads\/\d+$/) && method === 'DELETE') {
      const user = await auth(event.headers); return await deleteLead(path.split('/')[2], user)
    }
    if (path === '/calendar/public' && method === 'GET') return ok(await calendarPublic())
    if (path === '/calendar/admin' && method === 'GET') {
      const user = await auth(event.headers); return ok(await calendarAdmin(user))
    }
    if (path === '/calendar/block' && method === 'POST') {
      const user = await auth(event.headers); return await blockDay(body(event), user)
    }
    if (path === '/calendar/block-range' && method === 'POST') {
      const user = await auth(event.headers); return await blockRange(body(event), user)
    }
    if (path === '/calendar/unblock' && method === 'POST') {
      const user = await auth(event.headers); return await unblockDays(body(event), user)
    }
    if (path === '/calendar/bookings-mode' && method === 'POST') {
      const user = await auth(event.headers); return await bookingsMode(body(event), user)
    }
    if (path === '/uploads' && method === 'POST') {
      const user = await auth(event.headers); return await uploadFile(event, user)
    }
    const uploadMatch = path.match(/^\/uploads\/([^/]+)\/([^/]+)$/)
    if (uploadMatch) {
      const [, scope, filename] = uploadMatch
      if (method === 'GET') return await serveUpload(scope, filename)
      if (method === 'DELETE') {
        const user = await auth(event.headers); return await deleteUpload(scope, filename, user)
      }
    }
    if (path === '/debug' && method === 'GET') {
      const hasUrl = !!process.env.SUPABASE_URL
      const hasKey = !!process.env.SUPABASE_SERVICE_KEY
      let dbTest = 'no-data'
      try {
        const { data, error } = await supabase.from('users').select('email').limit(1)
        if (error) dbTest = 'error: ' + error.message
        else dbTest = data.length ? 'ok: ' + data[0].email : 'empty'
      } catch (e) { dbTest = 'catch: ' + e.message }
      return ok({ SUPABASE_URL: hasUrl, SUPABASE_SERVICE_KEY: hasKey, dbTest })
    }
    if (path === '/setup' && method === 'POST') return await setup()
    return err('Не найдено', 404)
  } catch (e) {
    if (e === 401) return err('Не авторизован', 401)
    console.error('API error:', e)
    return err(e.message || 'Внутренняя ошибка', 500)
  }
}
