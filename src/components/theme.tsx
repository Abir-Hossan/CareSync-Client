'use client'
import {Mark} from './artwork'
import {createContext,useContext,useLayoutEffect,useState,type ReactNode} from 'react'

type Choice = 'light' | 'dark' | 'system'
const Theme = createContext<{choice:Choice,select:(value:Choice)=>void} | null>(null)

export function ThemeProvider({children}:{children:ReactNode}) {
  const [choice,setChoice] = useState<Choice>('system')
  useLayoutEffect(()=>{
    // The inline head script handles the first paint. Reconcile the persisted
    // choice after hydration, even if the document attribute was replaced.
    const root=document.documentElement
    let saved=root.dataset.theme
    try { saved=localStorage.getItem('caresync.theme')??saved } catch { /* Private storage unavailable */ }
    if(saved==='dark'||saved==='light'){
      root.dataset.theme=saved
      setChoice(saved)
    }else if(saved==='system'){
      delete root.dataset.theme
      setChoice('system')
    }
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
