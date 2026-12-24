import { useState, useEffect } from 'react'
import { Menu, Moon, Sun } from 'lucide-react'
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
        <button className="header-menu-btn" onClick={onMenuToggle} title="Menu" aria-label="Menu">
          <Menu size={18} strokeWidth={1.5} />
        </button>
        <h1 className="header-title">{title}</h1>
      </div>
      <div className="header-right">
        <button
          onClick={toggleTheme}
          className="header-theme-btn"
          title={theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}
          aria-label={theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}
        >
          {theme === 'light' ? (
            <Moon size={16} strokeWidth={1.5} />
          ) : (
            <Sun size={16} strokeWidth={1.5} />
          )}
        </button>
        <div className="header-date">{formatDate(today)}</div>
      </div>
    </header>
  )
}
