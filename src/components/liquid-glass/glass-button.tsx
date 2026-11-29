'use client'

import { Button as SDKButton } from '@ui-sdk/react/button'
import { Children, cloneElement, type ComponentProps, type ReactElement, type ReactNode, type Ref } from 'react'

import { cn } from '@/lib/utils'
import { GlassLayer, type GlassMaterial } from './glass-layer'

export type GlassButtonSize = 'sm' | 'md' | 'lg' | 'xl'

export type GlassButtonProps = {
  children?: ReactNode
  material?: GlassMaterial
  size?: GlassButtonSize
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  tint?: number
  pull?: boolean
  asChild?: boolean
  className?: string
  ref?: Ref<HTMLButtonElement>
} & Omit<ComponentProps<typeof SDKButton>, 'children' | 'className' | 'render'>

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-5 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]',
  xl: 'h-16 gap-2.5 px-8 text-lg [&_svg]:size-5',
}

const fallback: Record<GlassMaterial, string> = {
  clear: 'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: 'border border-black/10 bg-white/45 text-neutral-900 shadow-sm dark:border-white/10 dark:bg-white/10 dark:text-white',
}

/** Site-wide Liquid Glass button. Keep this component aligned with the upstream MIT implementation. */
export function GlassButton({
  children,
  material = 'clear',
  size = 'md',
  icon,
  iconPosition = 'end',
  tint,
  pull = true,
  asChild = false,
  className = '',
  type = 'button',
  ref,
  ...rest
}: GlassButtonProps) {
  const child = asChild ? Children.only(children) as ReactElement<{ className?: string; children?: ReactNode }> : null
  const own = asChild ? `${child?.props.className ?? ''} ${className}` : className
  const corners = /(^|\s)!?rounded-/.test(own) ? '' : 'rounded-full'
  const classes = cn(
    'inline-flex shrink-0 cursor-pointer items-center justify-center font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0',
    corners,
    sizes[size],
    fallback[material],
    className,
  )
  const content = (label: ReactNode) => (
    <>
      <GlassLayer material={material} tint={tint} pull={pull} />
      {icon && iconPosition === 'start' && icon}
      {label}
      {icon && iconPosition === 'end' && icon}
    </>
  )

  if (asChild && child) {
    return cloneElement(
      child,
      { ...rest, ref, 'data-glass-host': '', className: cn(classes, child.props.className) } as Record<string, unknown>,
      content(child.props.children),
    )
  }

  return (
    <SDKButton ref={ref} data-glass-host="" type={type} className={classes} {...rest}>
      {content(children)}
    </SDKButton>
  )
}

export default GlassButton
