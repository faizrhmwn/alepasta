import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { formatRupiah } from '../utils/format'
import {
  isBluetoothSupported,
  getConnectedPrinterName,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  printReceiptBluetooth,
  printReceiptBrowser,
} from '../utils/printer'
import { showToast } from '../utils/toast'
import './ReceiptModal.css'

export default function ReceiptModal({ group, receiptIndex = 1, onClose }) {
  const [printerName, setPrinterName] = useState(getConnectedPrinterName())
  const [printing, setPrinting] = useState(false)
  const [connecting, setConnecting] = useState(false)

  if (!group || group.length === 0) return null

  const first = group[0]
  const dateObj = first.createdAt ? new Date(first.createdAt) : new Date()
  const dateStr = first.saleDate || dateObj.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const timeStr = dateObj.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).replace(/\./g, ':')

  const totalQty = group.reduce((s, x) => s + Number(x.quantity || 1), 0)
  const totalDiscount = group.reduce((s, x) => s + Number(x.discount || 0), 0)
  const totalPrice = group.reduce((s, x) => s + Number(x.totalPrice || 0), 0)
  const subtotal = totalPrice + totalDiscount
  // Format: DDMMYY-01 (tanggal + urutan trx di hari itu)
  const receiptNo = (() => {
    const parts = (dateStr || '').split('-')
    if (parts.length === 3) {
      const yy = parts[0].slice(-2)
      const mm = parts[1]
      const dd = parts[2]
      const seq = String(receiptIndex).padStart(2, '0')
      return `${dd}${mm}${yy}-${seq}`
    }
    return `${receiptIndex}`
  })()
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
      await printReceiptBluetooth(group, receiptNo)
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
    printReceiptBrowser(group, receiptNo)
  }

  return createPortal(
    <div className="receipt-modal-overlay" onClick={onClose}>
      <div className="receipt-modal-card animate-in" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-modal-header">
          <h3>Cetak Struk</h3>
          <button type="button" className="btn-action" onClick={onClose} title="Tutup" aria-label="Tutup">
            <X size={16} strokeWidth={1.5} />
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

        <div className="receipt-printer-slot">
          <div className="receipt-printer-mouth" aria-hidden="true" />
          <div className="receipt-paper receipt-paper-animate" id="printable-receipt">
          <img src="/logo-alepasta.png" alt="Alepasta" className="receipt-logo" />
          <div className="receipt-brand">ALEPASTA</div>
          <div className="receipt-tagline">Forget Your Diet, Come and Try It!</div>
          <div className="receipt-contact">IG: @alepasta.co · 0813-9010-8787</div>
          <div className="receipt-divider" />

          <div className="receipt-meta-row">
            <span>{dateStr}</span>
            <span>{first.orderType || 'Takeaway'}</span>
          </div>
          <div className="receipt-meta-row">
            <span>{timeStr}</span>
            <span>{first.paymentMethod || 'Cash'}</span>
          </div>
          <div className="receipt-meta-row">
            <span>No.{receiptNo}</span>
            <span />
          </div>
          {first.customerName && (
            <div className="receipt-notes">Pelanggan: {first.customerName}</div>
          )}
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
                  <div className="receipt-item-name">{idx + 1}. {item.productName}</div>
                  <div className="receipt-item-row">
                    <span>&nbsp;&nbsp;{qty} x {unit.toLocaleString('id-ID')}</span>
                    <span>{formatRupiah(lineSubtotal)}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="receipt-divider" />

          <div className="receipt-meta-row">
            <span>Total QTY : {totalQty}</span>
            <span />
          </div>
          <div className="receipt-meta-row">
            <span>Sub Total</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          {totalDiscount > 0 && (
            <div className="receipt-meta-row">
              <span>Diskon</span>
              <span>-{formatRupiah(totalDiscount)}</span>
            </div>
          )}

          <div className="receipt-total-row">
            <span>Total</span>
            <span>{formatRupiah(totalPrice)}</span>
          </div>

          <div className="receipt-divider" />
          <div className="receipt-footer">
            <div>Terimakasih Telah Memesan</div>
            <div>Forget Your Diet, Come and Try It!</div>
          </div>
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
    </div>,
    document.body
  )
}
