export interface ChartTheme {
  text: string
  muted: string
  grid: string
  surface: string
  border: string
  income: string
  expense: string
  accent: string
  dark: boolean
}

export function useChartTheme() {
  const mode = useColorMode()
  return computed<ChartTheme>(() => {
    const dark = mode.value === 'dark'
    return {
      dark,
      text: dark ? '#d9ddd9' : '#2c312d',
      muted: dark ? '#9aa29b' : '#61665f',
      grid: dark ? '#222825' : '#ecede9',
      surface: dark ? '#1d2320' : '#ffffff',
      border: dark ? '#38403b' : '#e4e5e0',
      income: dark ? '#4fa591' : '#176b5b',
      expense: dark ? '#d9ae62' : '#c08f3e',
      accent: dark ? '#5cb5a0' : '#176b5b',
    }
  })
}
