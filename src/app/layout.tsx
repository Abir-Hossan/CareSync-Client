import Link from 'next/link'
import './globals.css'
import {ThemeProvider,ThemePicker} from '../components/theme'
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
        <header className="flex flex-wrap justify-between">
          <nav aria-label="Main"><Link href="/">CareSync</Link></nav>
          <ThemePicker/>
        </header>
        <main className="grow">{children}</main>
        <footer>CareSync</footer>
      </ThemeProvider>
    </body>
  </html>
}

