import { execFileSync } from "node:child_process"
import { copyFile, mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises"

// Vite has just produced a clean dist. Limit HTTP access to its browser output.
const entries = await readdir("dist")
await mkdir("dist/public")
for (const entry of entries) await rename("dist/"+entry,"dist/public/"+entry)

const {name,type,engines,dependencies} = JSON.parse(await readFile("package.json","utf8"))
const manifest = {name,private:true,type,engines,scripts:{start:"node server/main.js"},dependencies}
await writeFile("dist/package.json",JSON.stringify(manifest,null,2)+"\n")
await copyFile("package-lock.json","dist/package-lock.json")
// Let npm prune the existing locked graph without resolving new versions online.
execFileSync(process.execPath,[process.env.npm_execpath,"install","--package-lock-only",
  "--offline","--ignore-scripts","--no-audit","--no-fund"],{cwd:"dist",stdio:"inherit"})
