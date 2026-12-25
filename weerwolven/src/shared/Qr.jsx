import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

export function Qr({ text }) {
  const { path, size } = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(text)
    q.make()
    const n = q.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`
    return { path: d, size: n + 6 }
  }, [text])
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR-code om mee te doen" shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#f5f2e8" /><path d={path} fill="#0e1c4a" />
    </svg>
  )
}
