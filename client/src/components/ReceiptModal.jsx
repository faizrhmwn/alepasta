import { useState } from 'react'
import { formatRupiah } from '../utils/format'
import {
  isBluetoothSupported,
  getConnectedPrinterName,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  printReceiptBluetooth,
} from '../utils/printer'
import { showToast } from '../utils/toast'
import './ReceiptModal.css'

export default function ReceiptModal({ group, onClose }) {
  const [printerName, setPrinterName] = useState(getConnectedPrinterName())
  const [printing, setPrinting] = useState(false)
  const [connecting, setConnecting] = useState(false)

  if (!group || group.length === 0) return null

  const first = group[0]
  const dateObj = first.createdAt ? new Date(first.createdAt) : new Date()
  const dateStr = first.saleDate
    ? first.saleDate.split('-').reverse().join('/')
    : dateObj.toLocaleDateString('id-ID')
  const timeStr = dateObj.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })

  const totalDiscount = group.reduce((s, x) => s + Number(x.discount || 0), 0)
  const totalPrice = group.reduce((s, x) => s + Number(x.totalPrice || 0), 0)
  const subtotal = totalPrice + totalDiscount
  const uniqueNotes = [...new Set(group.map((g) => g.notes).filter(Boolean))]

  async function handleConnect() {
    setConnecting(true)
    try {
      const name = await connectBluetoothPrinter()
      setPrinterName(name)
      showToast(`Terhubung ke ${name}`, 'success')
    } catch (err) {
      if (err.name !== 'NotFoundError') {
        showToast(err.message || 'Gagal menghubungkan printer', 'error')
      }
    } finally {
      setConnecting(false)
    }
  }

  function handleDisconnect() {
    disconnectBluetoothPrinter()
    setPrinterName(null)
    showToast('Printer Bluetooth diputuskan', 'success')
  }

  async function handleBluetoothPrint() {
    setPrinting(true)
    try {
      await printReceiptBluetooth(group)
      setPrinterName(getConnectedPrinterName())
      showToast('Struk berhasil dicetak via Bluetooth', 'success')
    } catch (err) {
      if (err.name !== 'NotFoundError') {
        showToast(err.message || 'Gagal mencetak via Bluetooth', 'error')
      }
    } finally {
      setPrinting(false)
    }
  }

  function handleBrowserPrint() {
    window.print()
  }

  return (
    <div className="modal-overlay receipt-modal-overlay" onClick={onClose}>
      <div className="receipt-modal-card animate-in" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-modal-header">
          <h3>Cetak Struk</h3>
          <button type="button" className="btn-action" onClick={onClose} title="Tutup">
            ✕
          </button>
        </div>

        <div className="receipt-bluetooth-bar">
          {printerName ? (
            <div className="receipt-bt-status connected">
              <span>Terhubung: <strong>{printerName}</strong></span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleDisconnect}>
                Putus
              </button>
            </div>
          ) : (
            <div className="receipt-bt-status">
              <span>{isBluetoothSupported() ? 'Printer Bluetooth belum terhubung' : 'Browser tidak mendukung Web Bluetooth'}</span>
              {isBluetoothSupported() && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleConnect}
                  disabled={connecting}
                >
                  {connecting ? 'Menghubungkan...' : 'Hubungkan Printer'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="receipt-paper" id="printable-receipt">
          <div className="receipt-brand">ALEPASTA</div>
          <div className="receipt-tagline">Pasta, Rice &amp; Snacks</div>
          <div className="receipt-divider" />

          <div className="receipt-meta-row">
            <span>Tanggal</span>
            <span>{dateStr} {timeStr}</span>
          </div>
          <div className="receipt-meta-row">
            <span>Order</span>
            <span>{first.orderType || 'Takeaway'} ({first.paymentMethod || 'Cash'})</span>
          </div>
          {uniqueNotes.length > 0 && (
            <div className="receipt-notes">Ket: {uniqueNotes.join('; ')}</div>
          )}

          <div className="receipt-divider" />

          <div className="receipt-items">
            {group.map((item, idx) => {
              const qty = Number(item.quantity || 1)
              const unit = Number(item.unitPrice || (Number(item.totalPrice || 0) / qty))
              const lineSubtotal = Number(item.totalPrice || 0) + Number(item.discount || 0)
              return (
                <div key={idx} className="receipt-item">
                  <div className="receipt-item-name">{item.productName}</div>
                  <div className="receipt-item-row">
                    <span>{qty} x {formatRupiah(unit)}</span>
                    <span>{formatRupiah(lineSubtotal)}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="receipt-divider" />

          {totalDiscount > 0 && (
            <>
              <div className="receipt-meta-row">
                <span>Subtotal</span>
                <span>{formatRupiah(subtotal)}</span>
              </div>
              <div className="receipt-meta-row">
                <span>Diskon</span>
                <span>-{formatRupiah(totalDiscount)}</span>
              </div>
            </>
          )}

          <div className="receipt-total-row">
            <span>TOTAL</span>
            <span>{formatRupiah(totalPrice)}</span>
          </div>

          <div className="receipt-divider" />
          <div className="receipt-footer">
            <div>Terima kasih!</div>
            <div>IG: @alepasta.co</div>
          </div>
        </div>

        <div className="receipt-modal-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleBrowserPrint}
          >
            Print Biasa / PDF
          </button>
          {isBluetoothSupported() && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleBluetoothPrint}
              disabled={printing}
            >
              {printing ? 'Mencetak...' : 'Print Bluetooth'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
