"use server"

import {
  decodeBlogForm,
  blogInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Blog,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  BLOG_ENTITY,
  createBlog,
  createBlogStore,
  updateBlog,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type BlogFormState = ContentFormState<Blog>

const handlers = createContentActionHandlers({
  schema: blogInputSchema,
  decodeForm: decodeBlogForm,
  entity: BLOG_ENTITY,
  cacheModule: "blogs",
  basePath: "/admin/blogs",
  publicPaths: ["/blogs", { path: "/blogs/[slug]", type: "page" }],
  getStore: () => createBlogStore(),
  createItem: (actor, input) => createBlog(actor, input),
  updateItem: (actor, id, input) => updateBlog(actor, id, input),
})

export async function createBlogAction(
  prev: BlogFormState,
  formData: FormData
): Promise<BlogFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateBlogAction(
  prev: BlogFormState,
  formData: FormData
): Promise<BlogFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionBlogAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkBlogAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteBlogAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderBlogAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
