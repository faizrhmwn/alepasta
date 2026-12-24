import './StatCard.css'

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
      <h3 className="stat-card-value">{value}</h3>
      {subtitle && <p className="stat-card-subtitle">{subtitle}</p>}
      {trend && (
        <span className={`stat-card-trend ${trend.direction}`}>
          {trend.direction === 'up' ? '↑' : '↓'} {trend.value}
        </span>
      )}
    </div>
  )
}
