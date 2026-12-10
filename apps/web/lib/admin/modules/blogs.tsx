import {
  createBlogAction,
  updateBlogAction,
  type BlogFormState,
} from "@workspace/actions/blogs"
import type { Blog } from "@workspace/schemas"
import { getBlogForAdmin, listAdminBlogs } from "@workspace/services"

import { BlogForm } from "@/app/(admin)/admin/blogs/_components/blog-form"
import { BlogsTable } from "@/app/(admin)/admin/blogs/_components/blog-table"
import { defineAdminModulePages } from "@/components/admin/crud/module-pages"

const BASE = "/admin/blogs"

export const pages = defineAdminModulePages<Blog, BlogFormState>({
  basePath: BASE,
  navTitle: "Blogs",
  listDescription:
    "Long-form posts with server-calculated reading time (200 words per minute).",
  entityLabel: "Blog post",
  entityPlural: "blog posts",
  emptyTitle: "No blog posts yet",
  emptyDescription:
    "Share research notes, teaching reflections, and technical explainers. Drafts stay private until published.",
  newDescription:
    "Write a new post. Reading time is recalculated automatically on save.",
  getRowTitle: (row) => row.title,
  listAdmin: listAdminBlogs,
  getForAdmin: getBlogForAdmin,
  createAction: createBlogAction,
  updateAction: updateBlogAction,
  Form: BlogForm,
  Table: BlogsTable,
})
