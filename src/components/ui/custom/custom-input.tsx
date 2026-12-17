'use client'

import { Info } from 'lucide-react'
import { forwardRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { Input } from '../input'

interface CustomInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string
  tooltip?: string
  /** When provided, clicking the tooltip icon calls this instead of showing the inline popover. */
  onTooltipClick?: () => void
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  variant?: 'default' | 'error' | 'success'
  size?: 'sm' | 'md' | 'lg'
  containerClassName?: string
  labelClassName?: string
  optionalLabel?: string
  hint?: string
  error?: string
  optionalLabelVariant?: 'default' | 'secondary' | 'destructive' | 'outline'
  isEditable?: boolean
  isRequired?: boolean
}

const labelVariantStyles = {
  default: 'text-primary',
  error: 'text-destructive',
  success: 'text-success',
} as const

const tooltipIconVariantStyles = {
  default: 'text-primary',
  error: 'text-destructive',
  success: 'text-success',
} as const

const iconVariantStyles = {
  default: 'text-muted-foreground',
  error: 'text-destructive',
  success: 'text-success',
} as const

const sizeStyles = {
  sm: 'h-12 px-5 text-sm',
  md: 'h-16 px-5',
  lg: 'h-18 px-5 text-lg',
} as const

export const CustomInput = forwardRef<HTMLInputElement, CustomInputProps>(
  (
    {
      label,
      tooltip,
      onTooltipClick,
      leftIcon,
      rightIcon,
      variant = 'default',
      size = 'md',
      disabled = false,
      isEditable = true,
      className,
      containerClassName,
      labelClassName,
      id,
      optionalLabel,
      optionalLabelVariant,
      hint,
      error,
      isRequired = false,
      ...props
    },
    ref
  ) => {
    const inputId = id
    const [showTooltip, setShowTooltip] = useState(false)
    const readOnlyClasses =
      'text-muted-foreground bg-card cursor-not-allowed focus:!outline-none focus:!bg-card focus:!border-border'
    const effectiveVariant = error ? 'error' : variant

    return (
      <div className={cn('flex flex-col gap-1', containerClassName)}>
        {label && (
          <div className="flex items-center gap-2">
            <label
              htmlFor={inputId}
              className={cn(
                'text-sm font-normal',
                labelVariantStyles[effectiveVariant],
                labelClassName
              )}
            >
              {label}
              {isRequired && <span className="text-destructive ml-1">*</span>}
            </label>

            {tooltip && (
              <div className="relative">
                {onTooltipClick ? (
                  <button
                    type="button"
                    aria-label={tooltip}
                    onClick={onTooltipClick}
                    className="flex items-center"
                  >
                    <Info
                      className={cn(
                        'h-4 w-4 cursor-pointer',
                        tooltipIconVariantStyles[effectiveVariant]
                      )}
                    />
                  </button>
                ) : (
                  <>
                    <Info
                      className={cn(
                        'h-4 w-4 cursor-help',
                        tooltipIconVariantStyles[effectiveVariant]
                      )}
                      onMouseEnter={() => setShowTooltip(true)}
                      onMouseLeave={() => setShowTooltip(false)}
                      onClick={() => setShowTooltip(!showTooltip)}
                    />
                    {showTooltip && (
                      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 z-50">
                        <div className="bg-popover border border-border rounded-md px-5 py-5 shadow-md max-w-xs">
                          <p className="text-sm text-popover-foreground">
                            {tooltip}
                          </p>
                          <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-popover" />
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <div className="relative">
          {leftIcon && (
            <div
              className={cn(
                'absolute left-5 top-1/2 transform -translate-y-1/2',
                iconVariantStyles[effectiveVariant]
              )}
            >
              {leftIcon}
            </div>
          )}

          <Input
            ref={ref}
            id={inputId}
            disabled={disabled}
            readOnly={!isEditable}
            aria-invalid={!!error}
            className={cn(
              'flex w-full rounded-xl border-2 bg-transparent shadow-none focus:bg-card disabled:bg-card transition-colors text-card-foreground font-normal truncate focus:border-ring',
              error ? 'border-destructive' : 'border-border',
              'file:border-0 file:bg-transparent file:text-sm file:font-medium',
              'placeholder:text-muted-foreground',
              'disabled:cursor-not-allowed disabled:opacity-50',
              sizeStyles[size],
              leftIcon && 'pl-15',
              rightIcon && 'pr-10',
              optionalLabel && !rightIcon && 'pr-[80px]',
              optionalLabel && rightIcon && 'pr-[140px]',
              !isEditable &&
                'focus:!outline-none focus:!bg-transparent focus:!border-border focus:!ring-0 focus:!ring-offset-0',
              !isEditable && readOnlyClasses,
              className
            )}
            {...props}
          />

          {optionalLabel && (
            <Badge
              variant="destructive"
              className={cn(
                'absolute top-1/2 transform -translate-y-1/2 text-xs',
                rightIcon ? 'right-[60px]' : 'right-4'
              )}
            >
              {optionalLabel}
            </Badge>
          )}

          {rightIcon && (
            <div
              className={cn(
                'absolute right-5 top-1/2 transform -translate-y-1/2',
                iconVariantStyles[effectiveVariant]
              )}
            >
              {rightIcon}
            </div>
          )}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {hint && !error && (
          <p className="text-xs text-muted-foreground">{hint}</p>
        )}
      </div>
    )
  }
)

CustomInput.displayName = 'CustomInput'
