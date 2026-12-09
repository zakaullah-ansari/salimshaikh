"use server"

import {
  decodeArticleForm,
  articleInputSchema,
  type ActionResult,
  type BulkTransitionInput,
  type Article,
  type ReorderInput,
  type StatusTransitionInput,
} from "@workspace/schemas"
import {
  ARTICLE_ENTITY,
  createArticle,
  createArticleStore,
  updateArticle,
} from "@workspace/services"
import { createContentActionHandlers, type ContentFormState } from "./_server"

export type ArticleFormState = ContentFormState<Article>

const handlers = createContentActionHandlers({
  schema: articleInputSchema,
  decodeForm: decodeArticleForm,
  entity: ARTICLE_ENTITY,
  cacheModule: "articles",
  basePath: "/admin/articles",
  publicPaths: ["/articles", { path: "/articles/[slug]", type: "page" }],
  getStore: () => createArticleStore(),
  createItem: (actor, input) => createArticle(actor, input),
  updateItem: (actor, id, input) => updateArticle(actor, id, input),
})

export async function createArticleAction(
  prev: ArticleFormState,
  formData: FormData
): Promise<ArticleFormState> {
  return handlers.createAction(prev, formData)
}

export async function updateArticleAction(
  prev: ArticleFormState,
  formData: FormData
): Promise<ArticleFormState> {
  return handlers.updateAction(prev, formData)
}

export async function transitionArticleAction(
  input: StatusTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.transitionAction(input)
}

export async function bulkArticleAction(
  input: BulkTransitionInput
): Promise<ActionResult<unknown>> {
  return handlers.bulkAction(input)
}

export async function hardDeleteArticleAction(
  prev: ActionResult<unknown> | null,
  formData: FormData
): Promise<ActionResult<unknown> | null> {
  return handlers.hardDeleteAction(prev, formData)
}

export async function reorderArticleAction(
  input: ReorderInput
): Promise<ActionResult<unknown>> {
  return handlers.reorderAction(input)
}
