import React,{useState,useEffect,useMemo,useRef} from "react"
import {createRoot} from "react-dom/client"
import {Incoming,Request,type Anchor,type Snapshot,type FileEntry} from "../api/contract"
import {hunks,paired,type Line} from "./hunks"
import "./style.css"

const narrow=matchMedia("(max-width:759px)").matches
const symbols={modified:"M",added:"A",deleted:"D",renamed:"R",conflict:"!",clean:""}
type Folder={dirs:Map<string,Folder>,files:FileEntry[]}
function folder():Folder{return {dirs:new Map(),files:[]}}
function tree(files:FileEntry[]){
  const root=folder()
  for(const file of files){
    let parent=root
    for(const name of file.path.split("/").slice(0,-1)){
      if(!parent.dirs.has(name))parent.dirs.set(name,folder())
      parent=parent.dirs.get(name)!
    }
    parent.files.push(file)
  }
  return root
}
function Branch({node,selected,select}:{node:Folder,selected:string,select:(path:string)=>void}){
  return <>{[...node.dirs].map(([name,child])=><details key={name} open><summary>{name}/</summary><div className="branch"><Branch node={child} selected={selected} select={select}/></div></details>)}
  {node.files.map(f=><button className={'file '+f.status} aria-current={selected===f.path} title={f.from?f.from+' → '+f.path:f.path} key={f.path} onClick={()=>select(f.path)}><span>{f.path.split("/").at(-1)}</span><b aria-label={f.status}>{symbols[f.status]}</b></button>)}</>
}
function App(){
  const [review,setReview]=useState<Snapshot>(),[path,setPath]=useState("")
  const [split,setSplit]=useState(!narrow),[open,setOpen]=useState(!narrow)
  const [status,setStatus]=useState("Connecting"),[index,setIndex]=useState(0)
  const [anchor,setAnchor]=useState<Anchor>(),[content,setContent]=useState(""),[notice,setNotice]=useState("")
  const [pending,setPending]=useState(false)
  const socket=useRef<WebSocket|null>(null),sequence=useRef(0)
  useEffect(()=>{
    let active=true,timer:ReturnType<typeof setTimeout>
    function connect(){
      const ws=new WebSocket('ws://'+location.host+'/rpc')
      socket.current=ws
      ws.onopen=()=>{setStatus("Connected");ws.send(JSON.stringify(Request.parse({jsonrpc:"2.0",id:++sequence.current,method:"review.get"})))}
      ws.onmessage=e=>{
        const msg=Incoming.parse(JSON.parse(e.data))
        if("error" in msg){setPending(false);setNotice(msg.error.message);return}
        const data="params" in msg?msg.params:msg.result
        if(data)setReview(data)
        else {setPending(false);setAnchor(undefined);setContent("");setNotice("Comment received")}
      }
      ws.onclose=()=>{if(active){setPending(false);setStatus("Reconnecting");timer=setTimeout(connect,1000)}}
    }
    connect();return ()=>{active=false;clearTimeout(timer);socket.current?.close()}
  },[])
  const files=review?.files
  const directory=useMemo(()=>tree(files??[]),[files])
  const selected=files?.find(f=>f.path===path)??files?.find(f=>f.status!=="clean")??files?.[0]
  const blocks=useMemo(()=>hunks(selected?.patch??""),[selected])
  const stops=useMemo(()=>files?.flatMap(f=>Array.from({length:f.status==="clean"?0:Math.max(1,hunks(f.patch).length)},(_,i)=>({path:f.path,i})))??[],[files])
  const position=stops.findIndex(s=>s.path===selected?.path && s.i===Math.min(index,Math.max(0,blocks.length-1)))
  function choose(p:string,i=0){setPath(p);setIndex(i);setAnchor(undefined);setContent("");setNotice("");if(matchMedia("(max-width:759px)").matches)setOpen(false)}
  useEffect(()=>{document.getElementById('hunk-'+index)?.scrollIntoView({block:"nearest"})},[path,index])
  function step(delta:number){const stop=stops[position+delta];if(stop)choose(stop.path,stop.i)}
  function cell(line:Line|undefined,side:"old"|"new"){
    if(!line)return <div className="blank"/>
    const number=line[side]!
    return <button className={'line '+(line.kind==="+"?"plus":line.kind==="-"?"minus":"")} aria-label={'Comment on '+side+' line '+number} onClick={()=>{setAnchor({path:selected!.path,side,line:number});setContent("");setNotice("")}}><small>{number}</small><i>{line.kind}</i><code>{line.text || " "}</code></button>
  }
  return <><header><strong>Worktree Review</strong><span>{review?.repository}</span><em>{status}</em></header>
  <div className="layout">{open&&<aside><h2>Files</h2><Branch node={directory} selected={selected?.path??""} select={choose}/></aside>}
  <main><nav><button onClick={()=>setOpen(!open)} aria-expanded={open}>{open?"Hide files":"Show files"}</button><div className="switch"><button aria-pressed={split} onClick={()=>setSplit(true)}>Split</button><button aria-pressed={!split} onClick={()=>setSplit(false)}>Inline</button></div><button disabled={position<=0} onClick={()=>step(-1)}>Previous diff</button><button disabled={position+1>=stops.length} onClick={()=>step(1)}>Next diff</button></nav>
  <section><h1>{selected?.path??(review?"Empty repository":"Opening repository…")}</h1>{selected&&<p>{selected.status}{selected.from&&' · moved from '+selected.from}</p>}
  {selected&&!blocks.length&&<pre>{selected.patch || (selected.status==="clean"?"No uncommitted changes.":"No text changes.")}</pre>}
  {blocks.map((h,i)=><article key={i} id={'hunk-'+i}><h3>{h.heading}</h3>{split?<><div className="pair labels"><span>HEAD</span><span>Working tree</span></div>{paired(h.lines).map((r,k)=><div className="pair" key={k}>{cell(r.left,"old")}{cell(r.right,"new")}</div>)}</>:h.lines.map((l,k)=><React.Fragment key={k}>{cell(l,l.kind==="-"?"old":"new")}</React.Fragment>)}</article>)}</section>
  {anchor&&<form onSubmit={e=>{e.preventDefault();if(socket.current?.readyState!==WebSocket.OPEN)return;socket.current.send(JSON.stringify(Request.parse({jsonrpc:"2.0",id:++sequence.current,method:"comment.add",params:{...anchor,content}})));setPending(true)}}>
  <label>Comment on {anchor.path} · {anchor.side} line {anchor.line}<textarea autoFocus value={content} onChange={e=>setContent(e.target.value)}/></label><button disabled={pending||!content.trim()||status!=="Connected"}>Send comment</button> <button type="button" onClick={()=>setAnchor(undefined)}>Cancel</button></form>}
  {notice&&<output>{notice}</output>}</main></div></>
}
createRoot(document.getElementById("root")!).render(<App/>)
