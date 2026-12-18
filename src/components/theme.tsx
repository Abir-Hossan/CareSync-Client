'use client'
import {Mark} from './artwork'
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react'

type Choice = 'light' | 'dark' | 'system'
const Theme = createContext<{choice:Choice,select:(value:Choice)=>void} | null>(null)

export function ThemeProvider({children}:{children:ReactNode}) {
  const [choice,setChoice] = useState<Choice>('system')
  useEffect(()=>{
    const saved = document.documentElement.dataset.theme
    if(saved==='dark'||saved==='light') setChoice(saved)
  },[])
  function select(value:Choice) {
    document.documentElement.dataset.theme = value
    setChoice(value)
    try { localStorage.setItem('caresync.theme',value) } catch { /* Private storage unavailable */ }
  }
  return <Theme.Provider value={{choice,select}}>{children}</Theme.Provider>
}

export function ThemePicker() {
  const theme = useContext(Theme)
  if(!theme) throw Error('ThemeProvider required')
  return <label className="theme"><Mark name="moon"/><select aria-label="Theme" title={`Theme — ${theme.choice}`} value={theme.choice} onChange={event=>{
    const value = event.target.value
    if(value==='light'||value==='dark'||value==='system') theme.select(value)
  }}>
    <option value="system">System</option>
    <option value="light">Light</option>
    <option value="dark">Dark</option>
  </select></label>
}
