"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Copy, Menu, Search, X } from "lucide-react"
import styles from "./guide.module.css"

type Entry = { title: string; id: string }

export function Contents({ chapters }: { chapters: (Entry & { headings: Entry[] })[] }) {
  const [active, setActive] = useState(chapters[0].id)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [matches, setMatches] = useState<Set<string>>(new Set())
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const headings = Array.from(document.querySelectorAll<HTMLElement>("article h2, article h3"))
    function update() {
      const current = headings.filter(h => h.getBoundingClientRect().top <= 155).pop()
      setActive(current?.id ?? headings[0].id)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])

  function search(value: string) {
    setQuery(value)
    const results = new Set<string>()
    let section = ""
    document.querySelectorAll("article > *").forEach(element => {
      if (element.matches("h2,h3")) section = element.id
      if (element.textContent?.toLowerCase().includes(value.trim().toLowerCase())) results.add(section)
    })
    setMatches(results)
  }

  function link(item: Entry) {
    return <a key={item.id} href={"#" + item.id} aria-current={active === item.id ? "location" : undefined}
      onClick={() => setOpen(false)}>{item.title}</a>
  }

  return (
    <nav className={styles.nav} aria-label="Guide contents" onKeyDown={event => {
      if (event.key === "Escape") { setOpen(false); button.current?.focus() }
    }}>
      <button ref={button} aria-expanded={open} aria-controls="guide-links" onClick={() => setOpen(!open)}>
        {open ? <X size={18} /> : <Menu size={18} />} Contents
      </button>
      <div id="guide-links" className={open ? styles.open : undefined}>
        <label><Search size={17} /><input type="search" aria-label="Search documentation" placeholder="Search the guide"
          value={query} onChange={event => search(event.target.value)} /></label>
        {query && !matches.size && <p role="status">No matching sections</p>}
        {chapters.map(chapter => {
          const visible = chapter.headings.filter(item => !query || matches.has(item.id))
          if (query && !visible.length && !matches.has(chapter.id)) return null
          return <section key={chapter.id}>{link(chapter)}{visible.map(link)}</section>
        })}
      </div>
    </nav>
  )
}

export function Snippet({ language, source }: { language: string; source: string }) {
  const [status, setStatus] = useState("Copy")
  const code = useRef<HTMLElement>(null)
  useEffect(() => {
    if (status === "Copy") return
    const timer = setTimeout(() => setStatus("Copy"), 2500)
    return () => clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(source)
      setStatus("Copied")
    } catch {
      if (code.current) window.getSelection()?.selectAllChildren(code.current)
      setStatus("Copy manually")
    }
  }

  return <div className={styles.snippet}>
    <div>{language === "sh" ? "Terminal" : language}
      <button onClick={copy} aria-live="polite">{status === "Copied" ? <Check size={15} /> : <Copy size={15} />}{status}</button>
    </div>
    <pre tabIndex={0}><code ref={code}>{source}</code></pre>
  </div>
}
