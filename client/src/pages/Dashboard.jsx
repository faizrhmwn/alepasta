import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import {
  Plus,
  Banknote,
  Package,
  Receipt,
  Award,
  TrendingUp,
  Clock,
  Inbox,
  BarChart2,
  ChevronRight,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import { getDashboard } from '../utils/api'
import {
  formatRupiah,
  formatDate,
  formatDateShort,
  getCategoryBadgeClass,
  getToday,
  groupSalesByTransaction,
  formatCategoryName,
} from '../utils/format'
import { showToast } from '../utils/toast'
import './Dashboard.css'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <p className="tooltip-label">{formatDateShort(label)}</p>
      <p className="tooltip-value">{formatRupiah(payload[0]?.value)}</p>
      {payload[0]?.payload?.items != null && (
        <p className="tooltip-sub">{payload[0].payload.items} item</p>
      )}
    </div>
  )
}

function RecentSaleGroup({ group }) {
  const [expanded, setExpanded] = useState(false)
  const totalGroupPrice = group.reduce((sum, s) => sum + s.totalPrice, 0)
  const totalGroupItems = group.reduce((sum, s) => sum + (s.quantity || 1), 0)
  const firstSale = group[0]

  const dateObj = new Date(firstSale.createdAt)
  const dateStr = dateObj.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
  const time = dateObj.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const timeString = `${dateStr}, ${time}`
  const isQris = firstSale.paymentMethod === 'QRIS'

  return (
    <li className="recent-sale-group">
      <button
        type="button"
        className={`recent-sale-trigger ${expanded ? 'expanded' : ''}`}
        onClick={() => setExpanded(!expanded)}
      >
        <div className="recent-sale-meta">
          <ChevronRight
            size={14}
            strokeWidth={1.5}
            className={`recent-sale-chevron ${expanded ? 'open' : ''}`}
          />
          <span className="order-type-badge">{firstSale.orderType || 'Dine-in'}</span>
          <span className={`payment-badge ${isQris ? 'qris' : 'cash'}`}>
            {firstSale.paymentMethod || 'Cash'}
          </span>
          <span className="recent-sale-count">{totalGroupItems} item</span>
          <span className="recent-sale-dot">·</span>
          <span className="recent-sale-time">{timeString}</span>
        </div>
        <div className="recent-sale-group-total">{formatRupiah(totalGroupPrice)}</div>
      </button>

      {expanded && (
        <div className="recent-sale-children">
          {group.map((sale, idx) => (
            <div key={idx} className="recent-sale-child-row">
              <div className="recent-sale-info">
                <span className={`badge ${getCategoryBadgeClass(sale.category)}`}>
                  {formatCategoryName(sale.category)}
                </span>
                <span className="recent-sale-name">{sale.productName}</span>
              </div>
              <div className="recent-sale-detail">
                <div className="recent-sale-qty">{sale.quantity}x</div>
                <div className="recent-sale-total">{formatRupiah(sale.totalPrice)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </li>
  )
}

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getDashboard()
      .then(setData)
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [])
  const today = getToday()

  if (loading) {
    return (
      <div className="animate-in">
        <div className="dashboard-welcome">
          <div>
            <div className="skeleton" style={{ width: 220, height: 28 }} />
            <div className="skeleton mt-1" style={{ width: 160, height: 16 }} />
          </div>
        </div>
        <div className="dashboard-stats">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skeleton skeleton-card" />
          ))}
        </div>
        <div className="dashboard-charts">
          <div className="skeleton skeleton-chart" />
          <div className="skeleton skeleton-chart" />
        </div>
      </div>
    )
  }

  const {
    today: todayData,
    thisMonth,
    lastMonth,
    topProducts,
    weeklyTrend,
    recentSales,
  } = data || {}

  const todayRevenue = todayData?.revenue || 0
  let revenueTrend = null

  if (weeklyTrend && weeklyTrend.length >= 2) {
    const yesterdayData = weeklyTrend[weeklyTrend.length - 2]
    const yesterdayRevenue = yesterdayData?.revenue || 0

    const diff = todayRevenue - yesterdayRevenue

    if (yesterdayRevenue === 0) {
      revenueTrend =
        todayRevenue > 0
          ? { direction: 'up', value: 'Kemarin Rp 0' }
          : { direction: 'up', value: 'Sama dengan kemarin' }
    } else if (diff > 0) {
      const ratio = todayRevenue / yesterdayRevenue
      const ratioText = ratio.toFixed(1).replace(/\.0$/, '').replace('.', ',')
      revenueTrend = { direction: 'up', value: `${ratioText}x lipat dari kemarin` }
    } else if (diff < 0) {
      const percentage = Math.round((Math.abs(diff) / yesterdayRevenue) * 100)
      revenueTrend = { direction: 'down', value: `${percentage}% dari kemarin` }
    } else {
      revenueTrend = { direction: 'up', value: 'Sama dengan kemarin' }
    }
  }

  let monthTrend = null
  const thisMonthRevenue = thisMonth?.revenue || 0
  const lastMonthRevenue = lastMonth?.revenue || 0

  if (lastMonthRevenue > 0) {
    const diffMonth = thisMonthRevenue - lastMonthRevenue
    const percentageMonth = Math.round((Math.abs(diffMonth) / lastMonthRevenue) * 100)
    if (diffMonth > 0) {
      monthTrend = { direction: 'up', value: `${percentageMonth}% vs bulan lalu` }
    } else if (diffMonth < 0) {
      monthTrend = { direction: 'down', value: `${percentageMonth}% vs bulan lalu` }
    }
  }

  return (
    <div className="animate-in">
      <div className="dashboard-welcome">
        <div>
          <h2>Ringkasan Hari Ini</h2>
          <p>{formatDate(today)}</p>
        </div>
        <Link to="/input" className="btn btn-primary dashboard-cta">
          <Plus size={16} strokeWidth={1.5} />
          <span>Input Penjualan</span>
        </Link>
      </div>

      <div className="dashboard-stats">
        <StatCard
          icon={Banknote}
          title="Pendapatan Hari Ini"
          value={formatRupiah(todayRevenue)}
          subtitle={`Cash: ${formatRupiah(todayData?.totalCash || 0)} · QRIS: ${formatRupiah(todayData?.totalQris || 0)}`}
          trend={revenueTrend}
          accent
          delay={0}
        />
        <StatCard
          icon={Package}
          title="Item Terjual Hari Ini"
          value={`${todayData?.items || 0} item`}
          delay={60}
        />
        <StatCard
          icon={Receipt}
          title="Transaksi Hari Ini"
          value={`${todayData?.transactions || 0} transaksi`}
          delay={120}
        />
        <StatCard
          icon={Banknote}
          title="Pendapatan Bulan Ini"
          value={formatRupiah(thisMonth?.revenue)}
          trend={monthTrend}
          delay={180}
        />
        <StatCard
          icon={Package}
          title="Item Terjual Bulan Ini"
          value={`${thisMonth?.items || 0} item`}
          delay={240}
        />
        <StatCard
          icon={Receipt}
          title="Transaksi Bulan Ini"
          value={`${thisMonth?.transactions || 0} transaksi`}
          delay={300}
        />
      </div>

      <div className="dashboard-charts">
        <div className="glass-card">
          <h3 className="dashboard-section-title">
            <Award size={16} strokeWidth={1.5} className="section-title-icon" />
            <span>Menu Terlaris Hari Ini</span>
          </h3>
          {topProducts?.length > 0 ? (
            <ul className="top-menu-list">
              {topProducts.slice(0, 5).map((item, idx) => (
                <li key={idx} className="top-menu-item">
                  <div className="top-menu-info">
                    <span className="top-menu-rank">{idx + 1}</span>
                    <span className="top-menu-name">{item.productName}</span>
                    <span className={`badge ${getCategoryBadgeClass(item.category)}`}>
                      {formatCategoryName(item.category)}
                    </span>
                  </div>
                  <div className="top-menu-stats">
                    <div className="top-menu-qty">{item.quantity}x</div>
                    <div className="top-menu-revenue">{formatRupiah(item.revenue)}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">
                <Inbox size={24} strokeWidth={1.5} />
              </div>
              <p>Belum ada penjualan hari ini</p>
            </div>
          )}
        </div>

        <div className="glass-card">
          <h3 className="dashboard-section-title">
            <TrendingUp size={16} strokeWidth={1.5} className="section-title-icon" />
            <span>Tren 7 Hari Terakhir</span>
          </h3>
          {weeklyTrend?.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={weeklyTrend}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDateShort}
                  stroke="var(--color-muted)"
                  tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
                />
                <YAxis
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  stroke="var(--color-muted)"
                  tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="var(--color-accent)"
                  strokeWidth={2}
                  fill="url(#colorRevenue)"
                  animationDuration={800}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">
                <BarChart2 size={24} strokeWidth={1.5} />
              </div>
              <p>Belum ada data tren</p>
            </div>
          )}
        </div>
      </div>

      <div className="glass-card">
        <h3 className="dashboard-section-title">
          <Clock size={16} strokeWidth={1.5} className="section-title-icon" />
          <span>Penjualan Terbaru</span>
        </h3>
        {recentSales?.length > 0 ? (
          <ul className="recent-sales-list">
            {groupSalesByTransaction(recentSales)
              .slice(0, 10)
              .map((group, groupIdx) => (
                <RecentSaleGroup key={groupIdx} group={group} />
              ))}
          </ul>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Inbox size={24} strokeWidth={1.5} />
            </div>
            <p>Belum ada penjualan</p>
          </div>
        )}
      </div>
    </div>
  )
}
