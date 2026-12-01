// ESC/POS Thermal Printer Utility (58mm, Web Bluetooth API)

const PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Standard BLE Thermal Printer
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // ISSC / Microchip
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Star / Generic
  '0000ff00-0000-1000-8000-00805f9b34fb', // Generic FF00
  '0000ffe0-0000-1000-8000-00805f9b34fb', // Generic FFE0
  '0000fee7-0000-1000-8000-00805f9b34fb', // Generic FEE7
]

let cachedDevice = null
let cachedCharacteristic = null

export function isBluetoothSupported() {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

export function getConnectedPrinterName() {
  if (cachedDevice?.gatt?.connected && cachedCharacteristic) {
    return cachedDevice.name || 'Printer Bluetooth'
  }
  return null
}

export function disconnectBluetoothPrinter() {
  try {
    if (cachedDevice?.gatt?.connected) {
      cachedDevice.gatt.disconnect()
    }
  } catch {
    // ignore disconnect errors
  }
  cachedDevice = null
  cachedCharacteristic = null
}

export async function connectBluetoothPrinter() {
  if (!isBluetoothSupported()) {
    throw new Error('Browser tidak mendukung Web Bluetooth. Gunakan Chrome di Android/Desktop atau gunakan Print Biasa.')
  }

  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: PRINTER_SERVICES,
  })

  device.addEventListener('gattserverdisconnected', () => {
    cachedCharacteristic = null
  })

  const server = await device.gatt.connect()
  const services = await server.getPrimaryServices()

  let writableChar = null
  for (const service of services) {
    try {
      const chars = await service.getCharacteristics()
      for (const c of chars) {
        if (c.properties.writeWithoutResponse || c.properties.write) {
          writableChar = c
          break
        }
      }
      if (writableChar) break
    } catch {
      // skip inaccessible services
    }
  }

  if (!writableChar) {
    device.gatt.disconnect()
    throw new Error('Printer Bluetooth tidak memiliki channel tulis (GATT write characteristic) yang kompatibel.')
  }

  cachedDevice = device
  cachedCharacteristic = writableChar
  return device.name || 'Printer Bluetooth'
}

// ── ESC/POS Helpers ─────────────────────────────────────────────────────────────

const ESC = 0x1b
const GS = 0x1d
const LINE_WIDTH = 32 // 58mm paper standard width

function formatRp(amount) {
  const num = Number(amount || 0)
  return 'Rp ' + num.toLocaleString('id-ID')
}

function formatNum(amount) {
  return Number(amount || 0).toLocaleString('id-ID')
}

function padLine(left, right, width = LINE_WIDTH) {
  const l = String(left)
  const r = String(right)
  const spaces = width - l.length - r.length
  if (spaces >= 1) {
    return l + ' '.repeat(spaces) + r
  }
  const maxLeft = Math.max(1, width - r.length - 1)
  return l.slice(0, maxLeft) + ' ' + r
}

function wrapText(text, width = LINE_WIDTH) {
  const clean = String(text || '').replace(/\r?\n/g, ' ').trim()
  if (!clean) return []
  const lines = []
  let current = ''
  for (const word of clean.split(' ')) {
    if ((current + ' ' + word).trim().length <= width) {
      current = (current + ' ' + word).trim()
    } else {
      if (current) lines.push(current)
      current = word.slice(0, width)
    }
  }
  if (current) lines.push(current)
  return lines
}

function encodeAscii(str) {
  const clean = String(str)
    .replace(/[^\x20-\x7E\n]/g, '')
  const bytes = new Uint8Array(clean.length)
  for (let i = 0; i < clean.length; i++) {
    bytes[i] = clean.charCodeAt(i)
  }
  return bytes
}

async function loadLogoEscPosBytes(src = '/logo-alepasta.png', targetWidth = 192) {
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.crossOrigin = 'anonymous'
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = src
    })

    const width = Math.ceil(targetWidth / 8) * 8 // multiple of 8
    const height = Math.max(1, Math.round((img.height / img.width) * width))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)

    const { data } = ctx.getImageData(0, 0, width, height)
    const bytesPerRow = width / 8
    const bitmap = new Uint8Array(bytesPerRow * height)

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4
        const a = data[idx + 3] / 255
        const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) * a + 255 * (1 - a)
        if (lum < 140) {
          bitmap[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7)
        }
      }
    }

    // GS v 0 m xL xH yL yH [data]
    const header = new Uint8Array([
      GS,
      0x76,
      0x30,
      0x00,
      bytesPerRow & 0xff,
      (bytesPerRow >> 8) & 0xff,
      height & 0xff,
      (height >> 8) & 0xff,
    ])
    const out = new Uint8Array(header.length + bitmap.length)
    out.set(header, 0)
    out.set(bitmap, header.length)
    return out
  } catch {
    return null
  }
}

export function buildEscPosReceipt(group, logoBytes = null, customReceiptNo = null) {
  const first = group[0] || {}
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
  const receiptNo = customReceiptNo || (first.id ? `${first.id}` : '-')

  const chunks = []
  const pushBytes = (...arr) => chunks.push(new Uint8Array(arr))
  const pushText = (str) => chunks.push(encodeAscii(str + '\n'))

  // Init
  pushBytes(ESC, 0x40)

  // Header (Center + Logo + Double Size)
  pushBytes(ESC, 0x61, 0x01) // center
  if (logoBytes) {
    chunks.push(logoBytes)
    pushText('')
  }
  pushBytes(GS, 0x21, 0x11)  // double width & height
  pushBytes(ESC, 0x45, 0x01) // bold on
  pushText('ALEPASTA')
  pushBytes(GS, 0x21, 0x00)  // normal size
  pushBytes(ESC, 0x45, 0x00) // bold off
  pushText('Forget Your Diet,')
  pushText('Come and Try It!')
  pushText('IG: @alepasta.co')
  pushText('WA: 0813-9010-8787')
  pushText('-'.repeat(LINE_WIDTH))

  // Meta (Left-Right 2 columns)
  pushBytes(ESC, 0x61, 0x00) // left
  pushText(padLine(dateStr, first.orderType || 'Takeaway'))
  pushText(padLine(timeStr, first.paymentMethod || 'Cash'))
  pushText(`No.${receiptNo}`)

  if (first.customerName) {
    for (const line of wrapText(`Pelanggan: ${first.customerName}`)) {
      pushText(line)
    }
  }
  const uniqueNotes = [...new Set(group.map((g) => g.notes).filter(Boolean))]
  if (uniqueNotes.length > 0) {
    for (const line of wrapText(`Ket: ${uniqueNotes.join('; ')}`)) {
      pushText(line)
    }
  }
  pushText('-'.repeat(LINE_WIDTH))

  // Items numbered
  group.forEach((item, idx) => {
    const qty = Number(item.quantity || 1)
    const unit = Number(item.unitPrice || (Number(item.totalPrice || 0) / qty))
    const lineTotal = Number(item.totalPrice || 0) + Number(item.discount || 0)
    pushBytes(ESC, 0x45, 0x01) // bold on
    for (const nameLine of wrapText(`${idx + 1}. ${item.productName || 'Item'}`)) {
      pushText(nameLine)
    }
    pushBytes(ESC, 0x45, 0x00) // bold off
    pushText(padLine(`  ${qty} x ${formatNum(unit)}`, formatRp(lineTotal)))
  })

  pushText('-'.repeat(LINE_WIDTH))

  pushText(`Total QTY : ${totalQty}`)
  pushText(padLine('Sub Total', formatRp(subtotal)))
  if (totalDiscount > 0) {
    pushText(padLine('Diskon', `-${formatRp(totalDiscount)}`))
  }

  pushBytes(ESC, 0x45, 0x01) // bold on
  pushText(padLine('Total', formatRp(totalPrice)))
  pushBytes(ESC, 0x45, 0x00) // bold off

  pushText('-'.repeat(LINE_WIDTH))
  pushBytes(ESC, 0x61, 0x01) // center
  pushText('Terimakasih Telah Memesan')
  pushText('Forget Your Diet,')
  pushText('Come and Try It!')
  pushText('\n\n\n')

  // Merge chunks
  const totalLen = chunks.reduce((s, c) => s + c.length, 0)
  const buffer = new Uint8Array(totalLen)
  let offset = 0
  for (const c of chunks) {
    buffer.set(c, offset)
    offset += c.length
  }
  return buffer
}

export async function printReceiptBluetooth(group, customReceiptNo = null) {
  if (!cachedDevice?.gatt?.connected || !cachedCharacteristic) {
    await connectBluetoothPrinter()
  }

  const logoBytes = await loadLogoEscPosBytes('/logo-alepasta.png', 192)
  const data = buildEscPosReceipt(group, logoBytes, customReceiptNo)
  const chunkSize = 20 // safe MTU for all BLE thermal printers
  for (let i = 0; i < data.length; i += chunkSize) {
    const slice = data.slice(i, i + chunkSize)
    if (cachedCharacteristic.properties.writeWithoutResponse) {
      await cachedCharacteristic.writeValueWithoutResponse(slice)
    } else {
      await cachedCharacteristic.writeValue(slice)
    }
    await new Promise((r) => setTimeout(r, 15))
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function printReceiptBrowser(group, customReceiptNo = null) {
  const first = group[0] || {}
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
  const receiptNo = customReceiptNo || (first.id ? `${first.id}` : '-')
  const uniqueNotes = [...new Set(group.map((g) => g.notes).filter(Boolean))]

  const itemsHtml = group
    .map((item, idx) => {
      const qty = Number(item.quantity || 1)
      const unit = Number(item.unitPrice || Number(item.totalPrice || 0) / qty)
      const lineTotal = Number(item.totalPrice || 0) + Number(item.discount || 0)
      return `
        <div class="item">
          <div class="item-name">${idx + 1}. ${escapeHtml(item.productName || 'Item')}</div>
          <div class="row">
            <span>&nbsp;&nbsp;${qty} x ${formatNum(unit)}</span>
            <span>${formatRp(lineTotal)}</span>
          </div>
        </div>
      `
    })
    .join('')

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Struk Alepasta - ${escapeHtml(receiptNo)}</title>
<style>
  @page { margin: 12mm; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #111111;
    font-family: "Courier New", Courier, monospace;
    font-size: 13px;
    line-height: 1.5;
  }
  .wrap {
    width: 100%;
    max-width: 360px;
    margin: 16px auto;
    padding: 20px 18px;
    border: 1px dashed #999999;
    border-radius: 8px;
    box-sizing: border-box;
  }
  .center { text-align: center; }
  .logo { display: block; margin: 0 auto 6px; max-width: 96px; height: auto; filter: grayscale(100%) contrast(180%); }
  .brand { font-size: 20px; font-weight: 700; letter-spacing: 1px; }
  .tagline { font-size: 12px; font-weight: 700; margin-top: 2px; }
  .contact { font-size: 11px; color: #444444; margin-top: 2px; }
  .div { border-top: 1px dashed #666666; margin: 10px 0; }
  .row { display: flex; justify-content: space-between; gap: 8px; }
  .item { margin-bottom: 7px; }
  .item-name { font-weight: 700; }
  .total { font-weight: 700; font-size: 16px; margin-top: 4px; }
  .notes { margin-top: 4px; word-break: break-word; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="center">
      <img src="${window.location.origin}/logo-alepasta.png" class="logo" alt="Alepasta" />
      <div class="brand">ALEPASTA</div>
      <div class="tagline">Forget Your Diet, Come and Try It!</div>
      <div class="contact">IG: @alepasta.co · 0813-9010-8787</div>
    </div>
    <div class="div"></div>
    <div class="row"><span>${escapeHtml(dateStr)}</span><span>${escapeHtml(first.orderType || 'Takeaway')}</span></div>
    <div class="row"><span>${escapeHtml(timeStr)}</span><span>${escapeHtml(first.paymentMethod || 'Cash')}</span></div>
    <div>No.${escapeHtml(receiptNo)}</div>
    ${first.customerName ? `<div class="notes">Pelanggan: ${escapeHtml(first.customerName)}</div>` : ''}
    ${uniqueNotes.length > 0 ? `<div class="notes">Ket: ${escapeHtml(uniqueNotes.join('; '))}</div>` : ''}
    <div class="div"></div>
    ${itemsHtml}
    <div class="div"></div>
    <div>Total QTY : ${totalQty}</div>
    <div class="row"><span>Sub Total</span><span>${formatRp(subtotal)}</span></div>
    ${totalDiscount > 0 ? `<div class="row"><span>Diskon</span><span>-${formatRp(totalDiscount)}</span></div>` : ''}
    <div class="row total"><span>Total</span><span>${formatRp(totalPrice)}</span></div>
    <div class="div"></div>
    <div class="center">
      <div>Terimakasih Telah Memesan</div>
      <div class="tagline">Forget Your Diet, Come and Try It!</div>
    </div>
  </div>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow.document
  doc.open()
  doc.write(html)
  doc.close()

  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow.focus()
      iframe.contentWindow.print()
      setTimeout(() => document.body.removeChild(iframe), 1000)
    }, 150)
  }
}
