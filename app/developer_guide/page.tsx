import { readFileSync } from "node:fs"
import path from "node:path"
import Image from "next/image"
import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { ArrowUpRight, Github, Link2 } from "lucide-react"
import station from "@/public/asset/legeharbw.jpg"
import logo from "@/public/asset/yy.png"
import { Contents, Snippet } from "./controls"
import styles from "./guide.module.css"

export const metadata = {
  title: "Developer guide | Yetarik Adera",
  description: "Local setup, bilingual content, payment integrations and deployment for Yetarik Adera.",
  robots: { index: false, follow: false },
}

const repository = "https://github.com/ruthaky/yetarik_adera"
const chapters = [
  { file: "README.md", id: "getting-started", title: "Getting started" },
  { file: "docs/development.md", id: "development", title: "Development" },
  { file: "docs/integrations.md", id: "integrations", title: "Integrations" },
  { file: "docs/operations.md", id: "operations", title: "Operations" },
]

function destination(file: string, href: string) {
  if (/^(https?:|mailto:|#|\/)/.test(href)) return href
  const [relative, hash] = href.split("#")
  const target = path.posix.join(path.posix.dirname(file), relative)
  const chapter = chapters.find(item => item.file === target)
  if (chapter) return "#" + (hash || chapter.id)
  const kind = target.endsWith("/") ? "tree" : "blob"
  return `${repository}/${kind}/main/${target}${hash ? "#" + hash : ""}`
}

function slug(title: string) {
  return title.toLowerCase().replace(/[^\w -]/g, "").replace(/ /g, "-")
}

function CheckoutFlow({ source }: { source: string }) {
  const actors = new Map(Array.from(source.matchAll(/participant (\w+) as (.+)/g), m => [m[1], m[2]]))
  return (
    <figure className={styles.flow}>
      <figcaption>Checkout sequence</figcaption>
      <ol>
        {Array.from(source.matchAll(/(\w+)--?>>([\w]+): (.+)/g), ([, from, to, message], i) => (
          <li key={i}><strong>{actors.get(from)} → {actors.get(to)}</strong> {message}</li>
        ))}
      </ol>
      <details><summary>View Mermaid source</summary><Snippet language="mermaid" source={source} /></details>
    </figure>
  )
}

export default function DeveloperGuide() {
  const docs = chapters.map(chapter => {
    const source = readFileSync(path.join(process.cwd(), chapter.file), "utf8")
      .replace(/^# .+$/m, "").replace(/^\[Home\].+$/m, "").trim()
    const headings = Array.from(source.matchAll(/^## (.+)$/gm), ([, title]) => ({ title, id: slug(title) }))
    return { ...chapter, source, headings }
  })

  return (
    <div className={styles.guide} id="top">
      <header className={styles.header}>
        <div>
          <a href="#top" className={styles.brand}>
            <Image src={logo} width={104} alt="" /> Yetarik Adera
          </a>
          <a href="/en">Website <ArrowUpRight size={16} /></a>
          <a href={repository}><Github size={17} /> GitHub</a>
        </div>
      </header>
      <div className={styles.layout}>
        <Contents chapters={docs.map(({ title, id, headings }) => ({ title, id, headings }))} />
        <main className={styles.main}>
          <div className={styles.hero}>
            <Image src={station} alt="" fill priority sizes="(max-width: 800px) 90vw, 560px" />
            <span>Yetarik Adera &nbsp; / &nbsp; Engineering</span>
            <h1>Developer guide</h1>
            <p>Set up the site, maintain bilingual content and manage donations and deployment.</p>
          </div>
          {docs.map(({ id, title, source, file }, index) => (
            <article key={id}>
              <h2 id={id}><span>0{index + 1}</span>{title}</h2>
              <Markdown remarkPlugins={[remarkGfm]} components={{
                a: ({ href = "", children }) => <a href={destination(file, href)}>{children}</a>,
                h2: ({ children }) => {
                  const anchor = slug(String(children))
                  return <h3 id={anchor}><a href={"#" + anchor}>{children} <Link2 size={17} /></a></h3>
                },
                h3: ({ children }) => <h4 id={slug(String(children))}>{children}</h4>,
                table: ({ children }) => <div className={styles.table} tabIndex={0}><table>{children}</table></div>,
                pre: ({ node }) => {
                  const code = node?.children[0]
                  if (code?.type !== "element" || code.children[0]?.type !== "text") return null
                  const language = String(code.properties.className || "").replace("language-", "")
                  const source = code.children[0].value.trimEnd()
                  return language === "mermaid" ? <CheckoutFlow source={source} /> :
                    <Snippet language={language} source={source} />
                },
              }}>{source}</Markdown>
            </article>
          ))}
          <footer><a href="#top">Back to top ↑</a><a href={repository + "/tree/main/docs"}>Documentation source ↗</a></footer>
        </main>
      </div>
    </div>
  )
}
