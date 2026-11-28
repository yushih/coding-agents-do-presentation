import test,{type TestContext} from "node:test"
import assert from "node:assert/strict"
import { execFileSync,spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtempSync,writeFileSync,rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect } from "effect"
import WebSocket from "ws"
import { snapshot } from "./repository"
import { Incoming } from "../api/contract"
import { hunks,paired } from "../web/hunks"

function fixture(t:TestContext){
  const root=mkdtempSync(join(tmpdir(),"review-test-"))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const git=(...args:string[])=>execFileSync("git",args,{cwd:root})
  const write=(path:string,text:string)=>writeFileSync(join(root,path),text)
  git("init","-q")
  return {root,git,write}
}
test("worktree inventory, rename, deletion, ignore rules and side coordinates",async t=>{
  const {root,git,write}=fixture(t)
  write(".gitignore","*.tmp\n");write("ignored.tmp","secret");write("move","hello\n");write("gone","gone\n");write("edit","old\n")
  git("add",".")
  assert.ok((await Effect.runPromise(snapshot(root))).files.every(f=>f.status==="added"))
  git("-c","user.name=Test","-c","user.email=t@example.test","commit","-qm","base")
  git("mv","move","moved");git("rm","gone");write("edit","new\n");write("new file","hello\n")
  const {files}=await Effect.runPromise(snapshot(root))
  assert.deepEqual(files.map(f=>[f.path,f.status]),[[".gitignore","clean"],["edit","modified"],["gone","deleted"],["moved","renamed"],["new file","added"]])
  assert.equal(files[3].from,"move")
  const [row]=paired(hunks(files[1].patch)[0].lines)
  assert.deepEqual([row.left?.old,row.right?.new,row.left?.text,row.right?.text],[1,1,"old","new"])
})
test("socket snapshot, noop comment and unsolicited repository update",{timeout:15000},async t=>{
  const {root,write}=fixture(t)
  const server=spawn(process.execPath,["--import","tsx","server/main.ts",root],{env:{...process.env,PORT:"15473"},stdio:["ignore","pipe","pipe"]})
  try {
    await Promise.race([once(server.stdout,"data"),once(server,"exit").then(()=>{throw Error("Server exited during startup")})])
    const ws=new WebSocket("ws://127.0.0.1:15473/rpc")
    try{
      await once(ws,"open")
      const receive=async()=>Incoming.parse(JSON.parse((await once(ws,"message"))[0].toString()))
      ws.send(JSON.stringify({jsonrpc:"2.0",id:1,method:"review.get"}))
      assert.ok("result" in await receive())
      ws.send(JSON.stringify({jsonrpc:"2.0",id:2,method:"comment.add",params:{path:"file",line:1,side:"new",content:"example"}}))
      assert.deepEqual(await receive(),{jsonrpc:"2.0",id:2,result:null})
      write("file","updated\n")
      const event=await receive()
      assert.ok("params" in event && event.params.files[0].patch.includes("+updated"))
    }finally{ws.terminate()}
  }finally{server.kill()}
})
