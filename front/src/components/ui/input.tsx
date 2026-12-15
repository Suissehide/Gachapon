import { cva } from 'class-variance-authority'
import { Check, ChevronDown, Minus, X } from 'lucide-react'
import { Select as RadixUiSelect } from 'radix-ui'
import React from 'react'

import { cn } from '../../libs/utils.ts'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}
interface TextAreaProps
  extends React.InputHTMLAttributes<HTMLTextAreaElement> {}
export interface SelectProps extends RadixUiSelect.SelectProps {
  id: string
  options: { value: string | number; label: string; icon?: React.ReactNode }[]
  placeholder?: string
  className?: string
  clearable?: boolean
  /** Libellé affiché dans le déclencheur, devant la valeur (« Trier : Gain »). */
  prefix?: string
}
interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Sélection partielle (case « tout » d'une liste) : affiche un tiret. */
  indeterminate?: boolean
}

export const inputVariants = cva(
  'flex h-9 w-full rounded-md border border-border bg-input px-3 py-1 mb-0 text-sm text-text transition-colors ' +
    'file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-text-light ' +
    'focus-visible:outline-none focus-visible:ring-0.5 focus-visible:ring-ring focus-visible:border-ring ' +
    'disabled:cursor-not-allowed disabled:opacity-50',
)

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(inputVariants(), className)}
        ref={ref}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'

const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        rows={4}
        className={cn(inputVariants(), 'min-h-[75px]', className)}
        ref={ref}
        {...props}
      />
    )
  },
)
TextArea.displayName = 'TextArea'

const Select = React.forwardRef<HTMLButtonElement, SelectProps>(
  (
    {
      options,
      placeholder,
      className,
      id,
      value,
      onValueChange,
      clearable = true,
      prefix,
      ...props
    },
    ref,
  ) => {
    const handleClear = (e: React.MouseEvent) => {
      e.stopPropagation()
      onValueChange?.('')
    }

    return (
      <div className="relative w-full">
        <RadixUiSelect.Root
          key={value}
          value={value}
          onValueChange={onValueChange}
          {...props}
        >
          <RadixUiSelect.Trigger
            ref={ref}
            className={cn(
              'inline-flex w-full h-[36px] items-center justify-between rounded-md border border-border bg-input px-3 py-2 text-sm text-text ' +
                'focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring transition-colors',
              props.disabled
                ? 'opacity-50 cursor-not-allowed'
                : 'cursor-pointer',
              className,
            )}
          >
            {prefix ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="text-text-light">{prefix}</span>
                <span className="font-semibold">
                  <RadixUiSelect.Value placeholder={placeholder} />
                </span>
              </span>
            ) : (
              <RadixUiSelect.Value placeholder={placeholder} />
            )}
            <RadixUiSelect.Icon asChild>
              <ChevronDown className="ml-2 h-4 w-4 text-text-light" />
            </RadixUiSelect.Icon>
          </RadixUiSelect.Trigger>

          <RadixUiSelect.Portal>
            <RadixUiSelect.Content
              id={id}
              position="popper"
              className="select-content z-150 rounded-md border border-border bg-popover shadow-lg shadow-black/20"
            >
              <RadixUiSelect.Viewport className="p-1">
                {options.map((option) => (
                  <RadixUiSelect.Item
                    key={option.value}
                    value={option.value.toString()}
                    className="relative flex cursor-pointer select-none items-center rounded px-2 py-1.5 text-sm text-text hover:bg-muted focus:bg-muted focus:outline-none"
                  >
                    <RadixUiSelect.ItemText>
                      <span className="inline-flex items-center gap-2">
                        {option.icon}
                        {option.label}
                      </span>
                    </RadixUiSelect.ItemText>
                    <RadixUiSelect.ItemIndicator className="absolute right-2">
                      <Check className="h-4 w-4 text-primary" />
                    </RadixUiSelect.ItemIndicator>
                  </RadixUiSelect.Item>
                ))}
              </RadixUiSelect.Viewport>
            </RadixUiSelect.Content>
          </RadixUiSelect.Portal>
        </RadixUiSelect.Root>

        {clearable && value !== '' && (
          <button
            type={'button'}
            onClick={handleClear}
            className="absolute right-9 top-1/2 -translate-y-1/2 text-text-light hover:text-text cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    )
  },
)
Select.displayName = 'Select'

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, indeterminate = false, ...props }, ref) => {
    const partial = indeterminate && !props.checked
    return (
      <label className="flex items-center mb-0 w-fit cursor-pointer select-none">
        <input
          type="checkbox"
          ref={ref}
          className="peer sr-only"
          aria-checked={partial ? 'mixed' : undefined}
          {...props}
        />
        <div
          className={cn(
            'h-5 w-5 flex items-center justify-center rounded border border-border bg-input transition-colors',
            'peer-checked:border-primary peer-checked:bg-primary/10',
            ' peer-checked:[&>svg]:opacity-100',
            partial && 'border-primary bg-primary/10',
            className,
          )}
          aria-hidden="true"
        >
          {partial ? (
            <Minus className="h-4 w-4 text-primary pointer-events-none" />
          ) : (
            <Check className="h-4 w-4 text-primary opacity-0 transition-opacity pointer-events-none" />
          )}
        </div>
      </label>
    )
  },
)
Checkbox.displayName = 'Checkbox'

export { Input, TextArea, Select, Checkbox }
