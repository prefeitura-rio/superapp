import type { ReactNode } from 'react'

interface CardBaseProps {
  children: ReactNode
  bgColor?: string
  isBack?: boolean
  showShine?: boolean
  className?: string
  shineDirection?: 'left-to-right' | 'right-to-left'
}

export function CardBase({
  children,
  bgColor,
  isBack = false,
  showShine = false,
  className = '',
  shineDirection = 'left-to-right',
}: CardBaseProps) {
  return (
    <div
      className={`relative flex h-full min-h-50 w-full min-w-0 flex-1 flex-col overflow-hidden rounded-2xl shadow-md text-white ${bgColor} ${className}`}
    >
      <div className="flex min-h-50 flex-1 flex-col justify-between p-6">
        <div className="flex min-h-[9.5rem] min-w-0 flex-1 flex-col justify-between">
          {children}
        </div>
      </div>

      {/* Blur circle - posição diferente para frente e verso */}
      <div
        className={`absolute w-80 h-80 bg-white opacity-20 rounded-full blur-2xl pointer-events-none ${
          isBack ? '-top-45 -left-35' : '-bottom-48 -right-35'
        }`}
      />

      {/* Shine animation */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className={`shine-animation ${showShine ? 'shine-active' : ''} ${
            shineDirection === 'right-to-left' ? 'shine-reverse' : ''
          }`}
        />
      </div>
    </div>
  )
}
