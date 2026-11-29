import { useState, useEffect } from 'react'
import { formatDate, getToday } from '../utils/format'
import './Header.css'

export default function Header({ title, onMenuToggle }) {
  const today = getToday()

  const [theme, setTheme] = useState(
    localStorage.getItem('alepasta-theme') || 'light'
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('alepasta-theme', theme)
  }, [theme])

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light')
  }

  return (
    <header className="header">
      <div className="header-left">
        <button className="header-menu-btn" onClick={onMenuToggle} title="Menu">
          ☰
        </button>
        <h1 className="header-title">{title}</h1>
      </div>
      <div className="header-right">
        <button
          onClick={toggleTheme}
          className="header-theme-btn"
          title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
        >
          {theme === 'light' ? '🌙' : '☀️'}
        </button>
        <div className="header-date">{formatDate(today)}</div>
      </div>
    </header>
  )
}
