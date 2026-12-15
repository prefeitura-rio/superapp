'use client'

import { ChevronDown, Clock, Tag } from 'lucide-react'
import type { ReactNode } from 'react'
import { CostIcon } from '@/assets/icons/cost-icon'
import { DepartmentIcon } from '@/assets/icons/department-icon'

interface QuickInfoItemProps {
  icon: ReactNode
  label: string
  value: string
  showArrow?: boolean
  onClick?: () => void
}

function QuickInfoItem({
  icon,
  label,
  value,
  showArrow = false,
  onClick,
}: QuickInfoItemProps) {
  const Component = onClick ? 'button' : 'div'
  const interactiveClasses = onClick
    ? 'cursor-pointer hover:bg-card/80 transition-colors focus:outline-none'
    : ''

  return (
    <Component
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`flex items-start gap-4 min-[896px]:gap-6 bg-background border border-border rounded-2xl p-4 w-full ${interactiveClasses}`}
    >
      <div className="shrink-0 flex w-10 h-10 items-center justify-center rounded-full bg-card aspect-square">
        <span className="text-foreground-light">{icon}</span>
      </div>

      <div className="flex flex-col flex-1 min-w-0">
        <span className="text-sm text-foreground-light">{label}</span>
        <span className="text-sm text-primary font-normal leading-5 wrap-break-word">
          {value}
        </span>
      </div>

      {showArrow && (
        <ChevronDown
          className="w-5 h-5 text-foreground-light shrink-0"
          strokeWidth={1.4}
        />
      )}
    </Component>
  )
}

interface QuickInfoCostProps {
  value: string
}

export function QuickInfoCost({ value }: QuickInfoCostProps) {
  return (
    <QuickInfoItem
      icon={<CostIcon className="w-5 h-5 text-foreground-light" />}
      label="Custo"
      value={value}
    />
  )
}

interface QuickInfoTimeProps {
  value: string
}

export function QuickInfoTime({ value }: QuickInfoTimeProps) {
  return (
    <QuickInfoItem
      icon={
        <Clock className="w-5 h-5 text-foreground-light" strokeWidth={1.4} />
      }
      label="Tempo de atendimento"
      value={value}
    />
  )
}

interface QuickInfoCategoryProps {
  value: string
}

export function QuickInfoCategory({ value }: QuickInfoCategoryProps) {
  return (
    <QuickInfoItem
      icon={<Tag className="w-5 h-5 text-foreground-light" strokeWidth={1.4} />}
      label="Categoria"
      value={value}
    />
  )
}

interface QuickInfoDepartmentProps {
  value: string
}

export function QuickInfoDepartment({ value }: QuickInfoDepartmentProps) {
  return (
    <QuickInfoItem
      icon={<DepartmentIcon className="w-5 h-5 text-foreground-light" />}
      label="Órgão gestor"
      value={value}
    />
  )
}

interface QuickInfoProps {
  children: ReactNode
}

export function QuickInfo({ children }: QuickInfoProps) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-card p-4">
      {children}
    </div>
  )
}
