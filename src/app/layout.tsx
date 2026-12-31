import './globals.css'
import './specialists/specialists.css'
import {ThemeProvider} from '../components/theme'
import type {ReactNode} from 'react'

export const metadata = {title:'CareSync'}
const initialize = `try {
  var theme = localStorage.getItem('caresync.theme')
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme
} catch {}`

export default function Layout({children}:{children:ReactNode}) {
  return <html lang="en" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{__html:initialize}} /></head>
    <body className="flex min-h-dvh flex-col" style={{margin:0}}>
      <ThemeProvider>
        {children}
      </ThemeProvider>
    </body>
  </html>
}
