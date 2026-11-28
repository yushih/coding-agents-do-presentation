import { mkdtemp, readFile, rename, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect } from "effect"
import type { ChatTranscript } from "../api/contract"

type Message = ChatTranscript["messages"][number]

export const createChat = Effect.gen(function*(){
  const directory = yield* Effect.tryPromise(()=>mkdtemp(join(tmpdir(),"worktree-chat-")))
  const sessions = new Map<string, Message[]>()
  const pending = new Map<string,{session:string, message:Message, version?:string}>()
  let clock = 0
  function transcript(session:string):ChatTranscript {
    return {messages:sessions.get(session) ?? []}
  }
  function send(session:string,text:string) {
    return Effect.gen(function*(){
      clock=Math.max(Date.now(),clock+1)
      const timestamp=String(clock)
      const file=join(directory,timestamp)
      yield* Effect.tryPromise(async()=>{
        await writeFile(file+".tmp",text,{flag:"wx",mode:0o600})
        await rename(file+".tmp",file)
      })
      const messages=sessions.get(session) ?? []
      const message={timestamp,text}
      messages.push(message)
      messages.sort((a,b)=>Number(a.timestamp)-Number(b.timestamp))
      sessions.set(session,messages)
      pending.set(timestamp,{session,message})
      return transcript(session)
    })
  }
  // Poll only expected replies. Waiting for stable size and mtime also handles
  // common editors that write directly to the final filename.
  function poll(notify:(session:string)=>void) {
    return Effect.tryPromise(async()=>{
      for(const [timestamp,item] of pending){
        const file=join(directory,timestamp+".reply")
        try {
          const info=await stat(file)
          if(!info.isFile())continue
          const version=info.size+"/"+info.mtimeMs
          if(item.version!==version){item.version=version;continue}
          const html=await readFile(file,"utf8")
          const after=await stat(file)
          if(after.size!==info.size || after.mtimeMs!==info.mtimeMs)continue
          item.message.html=html
          pending.delete(timestamp)
          notify(item.session)
        } catch(error){
          if((error as NodeJS.ErrnoException).code!=="ENOENT")console.error("Reading chat reply",error)
        }
      }
    })
  }
  return {directory,transcript,send,poll}
})
