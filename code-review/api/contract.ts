import { z } from "zod"

export const FileEntry = z.object({
  path: z.string(), from: z.string().optional(),
  status: z.enum(["clean","modified","added","deleted","renamed","conflict"]),
  patch: z.string()
})
export const Snapshot = z.object({ repository: z.string(), files: z.array(FileEntry) })
export const Anchor = z.object({ path: z.string(), side: z.enum(["old","new"]), line: z.number().int().positive() })
const base = z.object({jsonrpc: z.literal("2.0")})
const id = z.union([z.number().int(), z.string()])
export const GetReview = base.extend({ id, method: z.literal("review.get"), params: z.object({}).optional() })
export const AddComment = base.extend({ id, method: z.literal("comment.add"), params: Anchor.extend({content:z.string().trim().min(1)}) })
const chatSession = z.object({session:z.uuid()})
export const ChatOpen = base.extend({id,method:z.literal("chat.open"),params:chatSession})
export const ChatSend = base.extend({id,method:z.literal("chat.send"),params:chatSession.extend({
  text:z.string().refine(value=>value.trim().length>0)
})})
export const ChatTranscript = z.object({messages:z.array(z.object({
  timestamp:z.string(), text:z.string(), html:z.string().optional()
}))})
export type ChatTranscript = z.infer<typeof ChatTranscript>
export const ChatUpdated = base.extend({method:z.literal("chat.updated"),params:ChatTranscript})
export const Request = z.discriminatedUnion("method",[GetReview,AddComment,ChatOpen,ChatSend])
export const Updated = base.extend({method:z.literal("review.updated"),params:Snapshot})
export const Success = base.extend({id,result:z.union([Snapshot,ChatTranscript,z.null()])})
export const Failure = base.extend({id:id.nullable(),error:z.object({code:z.number().int(),message:z.string()})})
export const Presentation = z.object({pages:z.array(z.object({html:z.string()}))})
export type Presentation = z.infer<typeof Presentation>
export const PresentationUpload = {
  method:"POST", path:"/api/presentation", contentType:"application/toml",
  document:Presentation
} as const
export const PresentationUpdated = base.extend({method:z.literal("presentation.updated"),params:Presentation})
export const Incoming = z.union([Updated, PresentationUpdated, ChatUpdated, Success, Failure])
export type Snapshot = z.infer<typeof Snapshot>
export type FileEntry = z.infer<typeof FileEntry>
export type Anchor = z.infer<typeof Anchor>
