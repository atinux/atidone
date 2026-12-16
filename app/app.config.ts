export default defineAppConfig({
  ui: {
    colors: {
      primary: 'amber',
      neutral: 'stone'
    },
    card: {
      slots: {
        root: 'rounded-none overflow-hidden',
        header: 'p-0 sm:px-0',
        body: 'p-5 sm:p-6 space-y-5',
        footer: 'px-5 py-3 sm:px-6'
      },
      variants: {
        variant: {
          outline: {
            root: 'bg-elevated ring-1 ring-inverted divide-y divide-inverted shadow-[5px_5px_0_0_var(--ui-border-inverted)] dark:ring-accented dark:divide-default dark:shadow-[5px_5px_0_0_var(--ui-border-accented)]'
          }
        }
      }
    },
    button: {
      slots: {
        base: 'rounded-none font-mono uppercase tracking-[0.06em] cursor-pointer active:translate-x-px active:translate-y-px motion-reduce:active:translate-none transition-[background-color,color,border-color,box-shadow,transform] duration-150'
      },
      compoundVariants: [
        {
          color: 'primary',
          variant: 'solid',
          class: 'text-neutral-950 font-semibold ring-1 ring-inset ring-inverted dark:ring-primary shadow-[2px_2px_0_0_var(--ui-border-inverted)] dark:shadow-[2px_2px_0_0_var(--ui-border-accented)] hover:bg-primary/90 active:bg-primary/90 active:shadow-none'
        },
        {
          color: 'neutral',
          variant: 'solid',
          class: 'font-semibold shadow-[3px_3px_0_0_var(--ui-primary)] active:shadow-none'
        },
        {
          color: 'neutral',
          variant: 'outline',
          class: 'bg-elevated hover:bg-muted active:bg-muted'
        }
      ]
    },
    input: {
      slots: {
        base: 'rounded-none font-sans'
      },
      variants: {
        variant: {
          outline: 'text-highlighted bg-default ring-1 ring-inset ring-accented'
        }
      },
      compoundVariants: [
        {
          color: 'primary',
          variant: ['outline', 'subtle'],
          class: 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inverted dark:focus-visible:ring-primary'
        },
        {
          color: 'error',
          variant: ['outline', 'subtle'],
          class: 'ring-error outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error'
        }
      ]
    },
    switch: {
      slots: {
        base: 'rounded-none ring-1 ring-accented data-[state=unchecked]:bg-muted data-[state=checked]:ring-inverted dark:data-[state=checked]:ring-primary cursor-pointer',
        thumb: 'rounded-none shadow-none bg-inverted data-[state=checked]:bg-neutral-950'
      }
    },
    avatar: {
      slots: {
        root: 'rounded-none ring-1 ring-accented'
      }
    },
    badge: {
      slots: {
        base: 'rounded-none font-mono uppercase tracking-[0.08em]'
      }
    },
    dropdownMenu: {
      slots: {
        content: 'min-w-28 rounded-none ring-1 ring-inverted dark:ring-accented shadow-[4px_4px_0_0_var(--ui-border-inverted)] dark:shadow-[4px_4px_0_0_var(--ui-border-accented)]',
        item: 'items-center cursor-pointer before:rounded-none font-mono uppercase tracking-[0.06em]'
      }
    },
    toast: {
      slots: {
        root: 'rounded-none ring-1 ring-inverted dark:ring-accented shadow-[4px_4px_0_0_var(--ui-border-inverted)] dark:shadow-[4px_4px_0_0_var(--ui-border-accented)]',
        title: 'font-mono text-xs uppercase tracking-[0.04em]'
      }
    },
    formField: {
      slots: {
        error: 'mt-1.5 font-mono text-xs text-error'
      }
    },
    separator: {
      slots: {
        border: 'border-default'
      }
    }
  }
})
