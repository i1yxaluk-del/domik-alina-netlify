import { Link, useLocation, useNavigate } from 'react-router-dom'
import { clearToken, hasToken, api } from '../api.js'
import { useEffect, useState } from 'react'

export default function AdminShell({ children }) {
  const loc = useLocation()
  const nav = useNavigate()
  const [pwModal, setPwModal] = useState(false)
  const [pwForm, setPwForm] = useState({ current: '', next: '' })
  const [pwErr, setPwErr] = useState('')
  const [pwOk, setPwOk] = useState(false)

  useEffect(() => {
    if (!hasToken()) nav('/admin/login', { replace: true })
  }, [nav])

  function logout() {
    clearToken()
    nav('/admin/login', { replace: true })
  }

  async function changePassword(e) {
    e.preventDefault()
    setPwErr(''); setPwOk(false)
    try {
      await api.changePassword(pwForm.current, pwForm.next)
      setPwOk(true); setPwForm({ current: '', next: '' })
      setTimeout(() => setPwModal(false), 1200)
    } catch (e) { setPwErr(e.message) }
  }

  const is = (p) => loc.pathname === p ? 'active' : ''

  return (
    <div className="admin">
      <div className="container">
        <div className="admin__top">
          <div className="brand">
            <div className="brand__mark">A</div>
            <div className="brand__name">Domik · админ</div>
          </div>
          <div className="admin__nav">
            <Link className={is('/admin/leads')} to="/admin/leads">Заявки</Link>
            <Link className={is('/admin/calendar')} to="/admin/calendar">Календарь</Link>
            <Link className={is('/admin/landing-edit')} to="/admin/landing-edit">Landing-edit</Link>
            <a href="/" target="_blank" rel="noreferrer">Открыть сайт</a>
            <button className="btn btn--ghost" onClick={() => setPwModal(true)}>Сменить пароль</button>
            <button className="btn btn--ghost" onClick={logout}>Выйти</button>
          </div>
        </div>
        {children}
      </div>

      {pwModal && (
        <div className="lightbox" onClick={() => setPwModal(false)}>
          <div className="lightbox__panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <h3>Сменить пароль</h3>
            {pwOk && <div className="form__success">Пароль изменён</div>}
            {pwErr && <div className="form__error">{pwErr}</div>}
            <form onSubmit={changePassword}>
              <label>Текущий пароль</label>
              <input type="password" required value={pwForm.current} onChange={e => setPwForm({ ...pwForm, current: e.target.value })} />
              <label>Новый пароль (минимум 6 символов)</label>
              <input type="password" required minLength={6} value={pwForm.next} onChange={e => setPwForm({ ...pwForm, next: e.target.value })} />
              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button className="btn btn--primary" type="submit">Сохранить</button>
                <button className="btn btn--ghost" type="button" onClick={() => setPwModal(false)}>Отмена</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
