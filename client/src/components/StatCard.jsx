import { useEffect, useState } from 'react'
import './StatCard.css'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

function OdometerValue({ value }) {
  const str = String(value ?? '')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const raf = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <span className="odometer-wrap" aria-label={str}>
      {str.split('').map((ch, idx) => {
        if (ch >= '0' && ch <= '9') {
          const digit = Number(ch)
          return (
            <span key={`d-${idx}`} className="odometer-col" aria-hidden="true">
              <span
                className="odometer-track"
                style={{
                  transform: ready ? `translateY(-${digit * 10}%)` : 'translateY(0%)',
                }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="odometer-digit">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          )
        }
        return (
          <span key={`s-${idx}`} className="odometer-static" aria-hidden="true">
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        )
      })}
    </span>
  )
}

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  accent = false,
  delay = 0,
}) {
  return (
    <div
      className={`stat-card ${accent ? 'stat-card-accent' : ''}`}
      style={{
        animationDelay: `${delay}ms`,
      }}
    >
      <div className="stat-card-head">
        <p className="stat-card-title">{title}</p>
        {Icon && (
          <span className="stat-card-icon">
            <Icon size={16} strokeWidth={1.5} />
          </span>
        )}
      </div>
      <h3 className="stat-card-value">
        <OdometerValue value={value} />
      </h3>
      {subtitle && <p className="stat-card-subtitle">{subtitle}</p>}
      {trend && (
        <span className={`stat-card-trend ${trend.direction}`}>
          {trend.direction === 'up' ? '↑' : '↓'} {trend.value}
        </span>
      )}
    </div>
  )
}
