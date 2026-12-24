import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Banknote, Smartphone, Package, Receipt, BarChart2, FileText, Clock, Printer, Inbox } from 'lucide-react'
import StatCard from '../components/StatCard'
import ReceiptModal from '../components/ReceiptModal'
import HoldDeleteButton from '../components/HoldDeleteButton'
import { getDailyRecap, deleteSale, updateSale, getProducts, postSale } from '../utils/api'
import {
  formatRupiah,
  formatDate,
  getCategoryBadgeClass,
  getToday,
  formatCategoryName,
  groupSalesByTransaction,
} from '../utils/format'
import { showToast } from '../utils/toast'
import './RekapHarian.css'

export default function RekapHarian() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialDate = searchParams.get('date') || getToday()

  const [selectedDate, setSelectedDate] = useState(initialDate)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' })

  // Edit & Add Item State
  const [products, setProducts] = useState([])
  const [editingSale, setEditingSale] = useState(null)
  const [editForm, setEditForm] = useState({ productId: '', quantity: 1, orderType: 'Takeaway', paymentMethod: 'Cash', customerName: '', notes: '' })
  const [addingToGroup, setAddingToGroup] = useState(null)
  const [addForm, setAddForm] = useState({ productId: '', quantity: 1, notes: '' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [receiptGroup, setReceiptGroup] = useState(null)
  const [receiptIndex, setReceiptIndex] = useState(0)

  useEffect(() => {
    getProducts().then((list) => setProducts(list || [])).catch(() => {})
  }, [])

  const fetchRecap = () => {
    setLoading(true)
    getDailyRecap(selectedDate)
      .then(setData)
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchRecap()
  }, [selectedDate])

  function changeDate(offset) {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + offset)
    const newDate = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
    setSelectedDate(newDate)
    setSearchParams({ date: newDate }, { replace: true })
  }

  // Update URL if user changes date via input
  function handleDateChange(e) {
    const newDate = e.target.value
    setSelectedDate(newDate)
    setSearchParams({ date: newDate }, { replace: true })
  }

  const today = getToday()
  const isToday = selectedDate === today

  const summary = data?.summary || {}
  const items = data?.items || []

  const handleSort = (key) => {
    let direction = 'asc'
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc'
    }
    setSortConfig({ key, direction })
  }

  const sortedArray = [...items].sort((a, b) => {
    if (!sortConfig.key) return 0
    let aVal = a[sortConfig.key]
    let bVal = b[sortConfig.key]
    if (typeof aVal === 'string') aVal = aVal.toLowerCase()
    if (typeof bVal === 'string') bVal = bVal.toLowerCase()
    if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
    if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
    return 0
  })

  const getSortIndicator = (key) => {
    if (sortConfig.key !== key) return ' ↕'
    return sortConfig.direction === 'asc' ? ' ⬆' : ' ⬇'
  }
  const records = data?.records || []

  async function handleDelete(id) {
    try {
      await deleteSale(id)
      showToast('Penjualan berhasil dihapus', 'success')
      fetchRecap()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  function handleEditClick(sale) {
    setEditingSale(sale)
    setEditForm({
      productId: sale.productId || '',
      quantity: sale.quantity,
      orderType: sale.orderType || 'Takeaway',
      paymentMethod: sale.paymentMethod || 'Cash',
      customerName: sale.customerName || '',
      notes: sale.notes || '',
    })
  }

  function handleOpenAddItem(group) {
    setAddingToGroup(group)
    setAddForm({
      productId: products[0]?.id ? String(products[0].id) : '',
      quantity: 1,
      notes: '',
    })
  }

  async function handleAddItemToTx(e) {
    e.preventDefault()
    if (!addForm.productId || !addingToGroup?.length) return
    setIsSubmitting(true)
    const first = addingToGroup[0]
    try {
      await postSale({
        productId: Number(addForm.productId),
        quantity: Number(addForm.quantity),
        saleDate: first.saleDate || selectedDate,
        orderType: first.orderType || 'Takeaway',
        paymentMethod: first.paymentMethod || 'Cash',
        customerName: first.customerName || undefined,
        notes: addForm.notes.trim() || undefined,
        transactionId: first.transactionId || `TRX-${Date.now()}`,
      })
      showToast('Item berhasil ditambahkan ke transaksi', 'success')
      setAddingToGroup(null)
      fetchRecap()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleUpdateSale(e) {
    e.preventDefault()
    setIsSubmitting(true)
    try {
      await updateSale(editingSale.id, editForm)
      showToast('Data penjualan berhasil diubah', 'success')
      setEditingSale(null)
      fetchRecap()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="animate-in">
      <div className="rekap-nav">
        <button
          className="btn btn-ghost rekap-nav-btn"
          onClick={() => changeDate(-1)}
        >
          ◀
        </button>
        <input
          type="date"
          className="form-input"
          value={selectedDate}
          onChange={handleDateChange}
          style={{ width: 'auto' }}
        />
        <button
          className="btn btn-ghost rekap-nav-btn"
          onClick={() => changeDate(1)}
        >
          ▶
        </button>
        <span className="rekap-date-display">{formatDate(selectedDate)}</span>
      </div>

      {loading ? (
        <div className="rekap-stats">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="skeleton"
              style={{ height: 120, borderRadius: 'var(--radius-lg)' }}
            />
          ))}
        </div>
      ) : (
        <>
          <div className="rekap-stats">
            <StatCard
              icon={Banknote} accent
              title="Total Pendapatan"
              value={formatRupiah(summary.totalRevenue)}
              delay={0}
            />
            <StatCard
              icon={Banknote}
              title="Tunai / Cash"
              value={formatRupiah(summary.totalCash || 0)}
              delay={100}
              
            />
            <StatCard
              icon={Smartphone}
              title="QRIS / Digital"
              value={formatRupiah(summary.totalQris || 0)}
              delay={200}
              
            />
          </div>
          
          <div className="rekap-stats" style={{ marginTop: '1rem' }}>
            <StatCard
              icon={Package}
              title="Total Item"
              value={`${summary.totalItems || 0} item`}
              delay={300}
              
            />
            <StatCard
              icon={Receipt}
              title="Total Transaksi"
              value={`${summary.totalTransactions || 0} transaksi`}
              delay={400}
              
            />
          </div>

          {items.length > 0 ? (
            <div className="glass-card">
              <h3 className="records-title" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><BarChart2 size={16} strokeWidth={1.5} style={{ color: "var(--color-muted)" }} /><span>Ringkasan per Produk</span></h3>
              <div className="rekap-table-wrapper">
                <table className="glass-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th><span onClick={() => handleSort('productName')} style={{ cursor: 'pointer' }}>Produk{getSortIndicator('productName')}</span></th>
                      <th><span onClick={() => handleSort('category')} style={{ cursor: 'pointer' }}>Kategori{getSortIndicator('category')}</span></th>
                      <th style={{ textAlign: 'center' }}><span onClick={() => handleSort('quantity')} style={{ cursor: 'pointer' }}>Qty{getSortIndicator('quantity')}</span></th>
                      <th className="hide-on-mobile" style={{ textAlign: 'right' }}><span onClick={() => handleSort('unitPrice')} style={{ cursor: 'pointer' }}>Harga Satuan{getSortIndicator('unitPrice')}</span></th>
                      <th style={{ textAlign: 'right' }}><span onClick={() => handleSort('totalPrice')} style={{ cursor: 'pointer' }}>Total{getSortIndicator('totalPrice')}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedArray.map((item, idx) => (
                      <tr key={idx}>
                        <td>{idx + 1}</td>
                        <td>{item.productName}</td>
                        <td>
                          <span
                            className={`badge ${getCategoryBadgeClass(item.category)}`}
                          >
                            {formatCategoryName(item.category)}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>{item.quantity}</td>
                        <td className="hide-on-mobile" style={{ textAlign: 'right' }}>
                          {formatRupiah(item.unitPrice)}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {formatRupiah(item.totalPrice)}
                        </td>
                      </tr>
                    ))}
                    <tr className="summary-row">
                      <td colSpan="3" style={{ fontWeight: 600 }}>
                        Total
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 600 }}>
                        {summary.totalItems}
                      </td>
                      <td className="hide-on-mobile" />
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatRupiah(summary.totalRevenue)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="glass-card">
              <div className="empty-state">
                <div className="empty-state-icon"><Inbox size={24} strokeWidth={1.5} /></div>
                <p>Belum ada penjualan pada tanggal ini</p>
              </div>
            </div>
          )}

          {records.length > 0 && (
            <div className="glass-card records-section">
              <h3 className="records-title" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}><FileText size={16} strokeWidth={1.5} style={{ color: "var(--color-muted)" }} /><span>Detail Transaksi</span></h3>
              {groupSalesByTransaction(records).map((group, groupIdx, allGroups) => {
                const firstSale = group[0]
                const dateObj = new Date(firstSale.createdAt)
                const time = dateObj.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                const totalGroupPrice = group.reduce((sum, s) => sum + s.totalPrice, 0)
                
                return (
                  <div key={groupIdx} style={{ marginBottom: '1rem', background: 'var(--color-paper-2)', borderRadius: 'var(--radius-card)', border: '1px solid var(--color-rule)', overflow: 'hidden' }}>
                    <div style={{ padding: '10px 16px', background: 'var(--color-paper-3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--color-rule)' }}>
                       <div style={{ fontSize: '0.85rem', color: 'var(--color-muted)', display: 'flex', gap: '8px', alignItems: 'center' }}>
                         <strong style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><Clock size={14} strokeWidth={1.5} style={{ color: "var(--color-muted)" }} />{time}</strong>
                         <span className="order-type-badge">{firstSale.orderType || 'Dine-in'}</span>
                         <span className="order-type-badge" style={{ background: firstSale.paymentMethod === 'QRIS' ? '#8E44AD' : '#27AE60' }}>
                           {firstSale.paymentMethod || 'Cash'}
                         </span>
                         {firstSale.customerName && (
                           <strong style={{ color: 'var(--color-ink)' }}>• {firstSale.customerName}</strong>
                         )}
                       </div>
                       <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                         <span style={{ fontWeight: 'bold', color: 'var(--red)', fontSize: '0.9rem' }}>
                           {formatRupiah(totalGroupPrice)}
                         </span>
                         <button
                           type="button"
                           className="btn btn-ghost btn-sm"
                           onClick={() => handleOpenAddItem(group)}
                           title="Tambah Item ke Transaksi Ini"
                         >
                           + Item
                         </button>
                         <button
                           type="button"
                           className="btn btn-ghost btn-sm"
                           onClick={() => { setReceiptGroup(group); setReceiptIndex(allGroups.length - groupIdx) }}
                           title="Cetak Struk"
                         >
                           <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><Printer size={14} strokeWidth={1.5} />Struk</span>
                         </button>
                       </div>
                    </div>
                    <div style={{ padding: '8px 0' }}>
                      {group.map((rec) => (
                        <div key={rec.id} className="record-item" style={{ borderBottom: '1px solid var(--color-rule)', padding: '12px 16px', margin: 0, borderRadius: 0 }}>
                           <div className="record-info">
                             <span className={`badge ${getCategoryBadgeClass(rec.category)}`}>
                               {formatCategoryName(rec.category)}
                             </span>
                             <div>
                               <div className="record-name">{rec.productName}</div>
                               {rec.notes && <div className="record-notes">{rec.notes}</div>}
                             </div>
                           </div>
                           <div className="record-detail">
                             <div className="record-qty">{rec.quantity}x</div>
                             <div className="record-total">{formatRupiah(rec.totalPrice)}</div>
                           </div>
                           <div className="record-actions" style={{ marginLeft: '1rem', display: 'flex', gap: '0.5rem' }}>
                             <button className="btn-action edit" onClick={() => handleEditClick(rec)} title="Edit" aria-label="Edit">
                               <Pencil size={14} strokeWidth={1.5} />
                             </button>
                             <HoldDeleteButton onConfirm={() => handleDelete(rec.id)} title="Tahan untuk menghapus penjualan" />
                           </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Modal Edit Transaksi */}
      {editingSale && createPortal(
        <div className="modal-overlay" onClick={() => setEditingSale(null)}>
          <div className="modal-content animate-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">Edit Transaksi</h3>
            <form onSubmit={handleUpdateSale}>
              <div className="form-group">
                <label className="form-label">Produk</label>
                <select
                  className="form-input"
                  value={editForm.productId}
                  onChange={(e) => setEditForm({...editForm, productId: Number(e.target.value)})}
                  required
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatRupiah(p.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Tipe Pesanan</label>
                <select
                  className="form-input"
                  value={editForm.orderType}
                  onChange={(e) => setEditForm({...editForm, orderType: e.target.value})}
                >
                  <option value="Takeaway">Takeaway</option>
                  <option value="GrabFood">GrabFood</option>
                  <option value="ShopeeFood">ShopeeFood</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Metode Pembayaran</label>
                <select
                  className="form-input"
                  value={editForm.paymentMethod}
                  onChange={(e) => setEditForm({...editForm, paymentMethod: e.target.value})}
                >
                  <option value="Cash">Cash</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Jumlah (Qty)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.quantity}
                  onChange={(e) => setEditForm({...editForm, quantity: Math.max(1, Number(e.target.value))})}
                  min="1"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Nama Pembeli</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.customerName}
                  onChange={(e) => setEditForm({...editForm, customerName: e.target.value})}
                  placeholder="Contoh: Nana / BIS 1 - Nana"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Catatan</label>
                <textarea
                  className="form-input form-textarea"
                  value={editForm.notes}
                  onChange={(e) => setEditForm({...editForm, notes: e.target.value})}
                  rows={2}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setEditingSale(null)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {addingToGroup && createPortal(
        <div className="modal-overlay" onClick={() => setAddingToGroup(null)}>
          <div className="modal-content animate-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">Tambah Item ke Transaksi</h3>
            <p style={{ marginBottom: '1rem', color: 'var(--color-muted)', fontSize: 'var(--text-sm)' }}>
              {addingToGroup[0]?.customerName ? `Pelanggan: ${addingToGroup[0].customerName} • ` : ''}
              {addingToGroup[0]?.orderType || 'Takeaway'} • {addingToGroup[0]?.paymentMethod || 'Cash'}
            </p>
            <form onSubmit={handleAddItemToTx}>
              <div className="form-group">
                <label className="form-label">Pilih Produk</label>
                <select
                  className="form-input"
                  value={addForm.productId}
                  onChange={(e) => setAddForm({ ...addForm, productId: e.target.value })}
                  required
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatRupiah(p.price)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Jumlah (Qty)</label>
                <input
                  type="number"
                  className="form-input"
                  value={addForm.quantity}
                  onChange={(e) => setAddForm({ ...addForm, quantity: Math.max(1, Number(e.target.value)) })}
                  min="1"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Catatan (opsional)</label>
                <textarea
                  className="form-input form-textarea"
                  value={addForm.notes}
                  onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
                  rows={2}
                  placeholder="Contoh: extra pedas..."
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setAddingToGroup(null)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Menambahkan...' : '+ Tambah Item'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {receiptGroup && (
        <ReceiptModal group={receiptGroup} receiptIndex={receiptIndex} onClose={() => setReceiptGroup(null)} />
      )}
    </div>
  )
}
