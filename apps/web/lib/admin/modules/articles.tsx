import {
  createArticleAction,
  updateArticleAction,
  type ArticleFormState,
} from "@workspace/actions/articles"
import type { Article } from "@workspace/schemas"
import { getArticleForAdmin, listAdminArticles } from "@workspace/services"

import { ArticleForm } from "@/app/(admin)/admin/articles/_components/article-form"
import { ArticlesTable } from "@/app/(admin)/admin/articles/_components/article-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/articles"

export const pages = defineAdminModulePages<Article, ArticleFormState>({
  basePath: BASE,
  navTitle: "Articles",
  listDescription:
    "Long-form scholarly essays and technical articles with optional external links.",
  entityLabel: "Article",
  entityPlural: "articles",
  emptyTitle: "No articles yet",
  emptyDescription:
    "Write your first scholarly essay or technical article. Drafts stay private until published.",
  newDescription:
    "Compose a long-form scholarly article. Every save is recorded in the audit log.",
  getRowTitle: (row) => row.title,
  listAdmin: listAdminArticles,
  getForAdmin: getArticleForAdmin,
  createAction: createArticleAction,
  updateAction: updateArticleAction,
  Form: ArticleForm,
  Table: ArticlesTable,
})
