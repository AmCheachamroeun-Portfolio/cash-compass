export default defineAppConfig({
  ui: {
    colors: {
      primary: 'pine',
      success: 'pine',
      warning: 'amber',
      error: 'red',
      info: 'pine',
      neutral: 'graphite',
    },
    button: {
      slots: { base: 'font-medium cursor-pointer disabled:cursor-not-allowed' },
      defaultVariants: { size: 'md' },
    },
    formField: {
      slots: {
        label: 'text-[13px] font-medium text-toned',
        error: 'text-[13px]',
        help: 'text-[13px]',
      },
    },
    input: { slots: { root: 'w-full' } },
    select: { slots: { base: 'w-full cursor-pointer' } },
    textarea: { slots: { root: 'w-full' } },
    modal: {
      slots: {
        overlay: 'bg-graphite-950/40 dark:bg-black/60',
        title: 'text-base font-semibold',
      },
    },
    slideover: {
      slots: { overlay: 'bg-graphite-950/40 dark:bg-black/60', title: 'text-base font-semibold' },
    },
    toast: { slots: { title: 'text-sm font-medium' } },
  },
})
