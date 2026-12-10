import { describe, expect, it } from "vitest"
import {
  bulkTransitionInputSchema,
  hardDeleteInputSchema,
  parseListSearchParams,
  statusTransitionInputSchema,
} from "@workspace/schemas"
import { paginationItems } from "@workspace/services"

const SORTS = ["updatedAt", "title", "year", "order"] as const

describe("parseListSearchParams", () => {
  it("returns safe defaults for empty params", () => {
    expect(
      parseListSearchParams(
        {},
        { allowedSorts: SORTS, defaultSort: "updatedAt" }
      )
    ).toEqual({
      page: 1,
      pageSize: 20,
      search: "",
      statusFilter: "ALL",
      status: undefined,
      sortBy: "updatedAt",
      sortDir: "desc",
    })
  })

  it("parses valid filters, search, sort, and pagination (including Next array params)", () => {
    expect(
      parseListSearchParams(
        {
          q: ["  dengue  ", "ignored"],
          status: "published",
          sort: "year",
          dir: "asc",
          page: "3",
          pageSize: "50",
        },
        { allowedSorts: SORTS, defaultSort: "updatedAt" }
      )
    ).toEqual({
      page: 3,
      pageSize: 50,
      search: "dengue",
      statusFilter: "PUBLISHED",
      status: "PUBLISHED",
      sortBy: "year",
      sortDir: "asc",
    })
  })

  it("rejects unknown sort columns (orderBy injection) and malformed values", () => {
    const parsed = parseListSearchParams(
      {
        sort: "title; DROP TABLE admins;--",
        dir: "sideways",
        page: "-5",
        pageSize: "99999",
        status: "HACKED",
      },
      { allowedSorts: SORTS, defaultSort: "order", defaultDir: "asc" }
    )
    expect(parsed).toMatchObject({
      sortBy: "order",
      sortDir: "asc",
      page: 1,
      pageSize: 50,
      statusFilter: "ALL",
      status: undefined,
    })
  })

  it("honors defaultDir 'asc' when ?dir= is omitted or blank", () => {
    for (const params of [{}, { dir: "" }, { sort: "order" }]) {
      const parsed = parseListSearchParams(params, {
        allowedSorts: SORTS,
        defaultSort: "order",
        defaultDir: "asc",
      })
      expect(parsed.sortBy).toBe("order")
      expect(parsed.sortDir).toBe("asc")
    }
  })

  it("caps pageSize minimum at 10 and truncates search to 200 chars", () => {
    const parsed = parseListSearchParams(
      { pageSize: "1", q: "x".repeat(500), page: "99999999" },
      { allowedSorts: SORTS, defaultSort: "title" }
    )
    expect(parsed.pageSize).toBe(10)
    expect(parsed.search).toHaveLength(200)
    expect(parsed.page).toBe(10_000)
  })
})

describe("paginationItems & statusTransitionInputSchema", () => {
  it("returns all pages when short and ellipses around current page when long", () => {
    expect(paginationItems(1, 5)).toEqual([1, 2, 3, 4, 5])
    expect(paginationItems(1, 20)).toEqual([1, 2, "ellipsis-end", 20])
    expect(paginationItems(10, 20)).toEqual([
      1,
      "ellipsis-start",
      9,
      10,
      11,
      "ellipsis-end",
      20,
    ])
    expect(paginationItems(20, 20)).toEqual([1, "ellipsis-start", 19, 20])
    expect(paginationItems(99, 3)).toEqual([1, 2, 3])
  })

  it("validates single-row status transitions strictly", () => {
    const id = "11111111-1111-4111-8111-111111111111"
    for (const transition of ["PUBLISH", "DRAFT", "ARCHIVE", "RESTORE"]) {
      expect(
        statusTransitionInputSchema.safeParse({ id, transition }).success
      ).toBe(true)
    }
    expect(
      statusTransitionInputSchema.safeParse({ id, transition: "DELETE" })
        .success
    ).toBe(false)
  })
})

describe("hardDeleteInputSchema & bulkTransitionInputSchema", () => {
  const id = "11111111-1111-4111-8111-111111111111"

  it("validates hard-delete payloads", () => {
    expect(
      hardDeleteInputSchema.safeParse({ id, confirmTitle: "Exact title" })
        .success
    ).toBe(true)
    expect(
      hardDeleteInputSchema.safeParse({ id: "not-a-uuid", confirmTitle: "x" })
        .success
    ).toBe(false)
  })

  it("enforces 1..100 unique-schema ids and locked transitions", () => {
    expect(
      bulkTransitionInputSchema.safeParse({ ids: [], transition: "PUBLISH" })
        .success
    ).toBe(false)
    expect(
      bulkTransitionInputSchema.safeParse({
        ids: [id],
        transition: "HARD_DELETE",
      }).success
    ).toBe(false)
    expect(
      bulkTransitionInputSchema.safeParse({
        ids: Array.from({ length: 101 }, () => id),
        transition: "ARCHIVE",
      }).success
    ).toBe(false)
    expect(
      bulkTransitionInputSchema.safeParse({ ids: [id], transition: "RESTORE" })
        .success
    ).toBe(true)
  })
})
