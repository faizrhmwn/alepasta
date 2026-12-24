import { useState, useEffect } from 'react'
import { flushSync } from 'react-dom'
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

  const toggleTheme = (e) => {
    const nextTheme = theme === 'light' ? 'dark' : 'light'
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!document.startViewTransition || prefersReduced) {
      setTheme(nextTheme)
      return
    }

    const rect = e.currentTarget.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    )

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        setTheme(nextTheme)
      })
      document.documentElement.setAttribute('data-theme', nextTheme)
    })

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 420,
          easing: 'cubic-bezier(0.25, 0, 0, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      )
    })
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
