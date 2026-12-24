import { useRef, useState, useEffect } from 'react'
import { Trash2 } from 'lucide-react'
import './HoldDeleteButton.css'

export default function HoldDeleteButton({
  onConfirm,
  holdMs = 850,
  title = 'Tahan untuk menghapus',
}) {
  const [holding, setHolding] = useState(false)
  const [busy, setBusy] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  function startHold() {
    if (busy) return
    setHolding(true)
    timerRef.current = setTimeout(async () => {
      setHolding(false)
      setBusy(true)
      try {
        await onConfirm?.()
      } finally {
        setBusy(false)
      }
    }, holdMs)
  }

  function cancelHold() {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setHolding(false)
  }

  return (
    <button
      type="button"
      className={`btn-action delete hold-delete-btn ${holding ? 'is-holding' : ''}`}
      style={{ '--hold-ms': `${holdMs}ms` }}
      title={title}
      aria-label={title}
      disabled={busy}
      onPointerDown={(e) => {
        if (e.button === 0 || e.pointerType !== 'mouse') startHold()
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault()
          startHold()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') cancelHold()
      }}
    >
      <span className="hold-delete-fill" aria-hidden="true" />
      <span className="hold-delete-icon">
        <Trash2 size={14} strokeWidth={1.5} />
      </span>
    </button>
  )
}
