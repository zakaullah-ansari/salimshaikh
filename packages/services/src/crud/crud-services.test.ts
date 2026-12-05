import { describe, expect, it, vi } from "vitest"
import type { Actor, Status } from "@workspace/schemas"
import {
  ServiceError,
  assertHardDeleteAllowed,
  ensureUniqueSlug,
  normalizeReorderItems,
  paginateWindow,
  paginationRange,
  planBulkTransition,
  runBulkTransition,
  runHardDelete,
  runReorder,
  runRestoreFromTrash,
  runSoftDelete,
  runStatusTransition,
  slugifyTitle,
  toPaginated,
  transitionStatus,
  type LifecycleRow,
} from "@workspace/services"

const ADMIN: Actor = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "admin@example.com",
  role: "ADMIN",
}
const FIXED_NOW = new Date("2026-02-01T12:00:00.000Z")
const clock = { now: () => FIXED_NOW }

interface TestRow extends LifecycleRow {
  title: string
  publishedAt?: Date | null
}

const row = (
  id: string,
  status: Status,
  extra: Partial<TestRow> = {}
): TestRow => ({
  id,
  title: `Item ${id}`,
  status,
  deletedAt: null,
  ...extra,
})

function expectServiceError(
  promise: Promise<unknown> | (() => unknown),
  code: string
) {
  if (typeof promise === "function") {
    try {
      promise()
      throw new Error("Expected ServiceError")
    } catch (error) {
      expect(error).toBeInstanceOf(ServiceError)
      expect((error as ServiceError).code).toBe(code)
    }
    return
  }
  return expect(promise).rejects.toMatchObject({
    name: "ServiceError",
    code,
  })
}

describe("slugifyTitle & ensureUniqueSlug", () => {
  it("normalizes diacritics, punctuation, and whitespace", () => {
    expect(
      slugifyTitle("  Optimized Ensemble Classifiers — Café & IoT! ")
    ).toBe("optimized-ensemble-classifiers-cafe-iot")
    expect(slugifyTitle("Dr. Shaikh’s Research (2024)")).toBe(
      "dr-shaikhs-research-2024"
    )
    expect(slugifyTitle("###")).toBe("item")
  })

  it("truncates at word boundaries without trailing hyphens", () => {
    expect(slugifyTitle("dengue prediction models", 18)).toBe(
      "dengue-prediction"
    )
    expect(slugifyTitle("dengue prediction models", 17)).toBe(
      "dengue-prediction"
    )
    expect(slugifyTitle("dengue prediction models", 16)).toBe("dengue")
  })

  it("appends -2, -3 when candidates are taken", async () => {
    const taken = new Set(["dengue-prediction", "dengue-prediction-2"])
    const slug = await ensureUniqueSlug("Dengue Prediction", (c) =>
      taken.has(c)
    )
    expect(slug).toBe("dengue-prediction-3")
  })

  it("fails with CONFLICT after exhausting 100 attempts", async () => {
    await expectServiceError(
      ensureUniqueSlug("dup", () => true),
      "CONFLICT"
    )
  })
})

describe("pagination", () => {
  it("computes clamped windows and out-of-range flags", () => {
    expect(paginateWindow(1, 20, 0)).toMatchObject({
      totalPages: 1,
      page: 1,
      skip: 0,
      outOfRange: false,
    })
    expect(paginateWindow(9, 20, 45)).toMatchObject({
      totalPages: 3,
      page: 3,
      skip: 40,
      outOfRange: true,
    })
    expect(paginateWindow(2, 20, 45)).toMatchObject({
      totalPages: 3,
      page: 2,
      skip: 20,
      outOfRange: false,
    })
  })

  it("formats 1-based display ranges and Paginated payloads", () => {
    expect(paginationRange(1, 20, 0)).toEqual({ start: 0, end: 0 })
    expect(paginationRange(3, 20, 45)).toEqual({ start: 41, end: 45 })
    expect(toPaginated(["a"], 45, 3, 20)).toEqual({
      items: ["a"],
      total: 45,
      page: 3,
      pageSize: 20,
      totalPages: 3,
    })
    expect(toPaginated([], 0, 1, 20).totalPages).toBe(0)
  })
})

describe("status lifecycle", () => {
  it("follows DRAFT <-> PUBLISHED -> ARCHIVED -> RESTORE -> DRAFT", () => {
    expect(transitionStatus("DRAFT", "PUBLISH")).toBe("PUBLISHED")
    expect(transitionStatus("PUBLISHED", "DRAFT")).toBe("DRAFT")
    expect(transitionStatus("PUBLISHED", "ARCHIVE")).toBe("ARCHIVED")
    expect(transitionStatus("DRAFT", "ARCHIVE")).toBe("ARCHIVED")
    expect(transitionStatus("ARCHIVED", "RESTORE")).toBe("DRAFT")
  })

  it("rejects publishing or drafting directly from ARCHIVED", () => {
    expectServiceError(
      () => transitionStatus("ARCHIVED", "PUBLISH"),
      "CONFLICT"
    )
    expectServiceError(() => transitionStatus("ARCHIVED", "DRAFT"), "CONFLICT")
  })

  it("requires an admin actor", async () => {
    await expectServiceError(
      runStatusTransition(null, "a", "PUBLISH", {
        findById: async () => row("a", "DRAFT"),
        updateStatus: async (_id, data) => row("a", data.status),
      }),
      "UNAUTHORIZED"
    )
  })

  it("sets publishedAt only on first publish and skips no-op writes", async () => {
    const updateStatus = vi.fn(
      async (id: string, data: { status: Status; publishedAt?: Date }) =>
        row(id, data.status, { publishedAt: data.publishedAt ?? FIXED_NOW })
    )
    const first = await runStatusTransition(
      ADMIN,
      "a",
      "PUBLISH",
      {
        findById: async () => row("a", "DRAFT", { publishedAt: null }),
        updateStatus,
      },
      "Publication",
      clock
    )
    expect(first.changed).toBe(true)
    expect(updateStatus).toHaveBeenCalledWith(
      "a",
      {
        status: "PUBLISHED",
        publishedAt: FIXED_NOW,
      },
      "DRAFT"
    )

    updateStatus.mockClear()
    const noop = await runStatusTransition(
      ADMIN,
      "a",
      "PUBLISH",
      {
        findById: async () => row("a", "PUBLISHED", { publishedAt: FIXED_NOW }),
        updateStatus,
      },
      "Publication",
      clock
    )
    expect(noop.changed).toBe(false)
    expect(updateStatus).not.toHaveBeenCalled()
  })

  it("treats soft-deleted rows as NOT_FOUND for status transitions", async () => {
    await expectServiceError(
      runStatusTransition(ADMIN, "a", "PUBLISH", {
        findById: async () => row("a", "DRAFT", { deletedAt: FIXED_NOW }),
        updateStatus: async (id, data) => row(id, data.status),
      }),
      "NOT_FOUND"
    )
  })

  it("soft-deletes and restores from trash idempotently", async () => {
    let current = row("a", "PUBLISHED")
    const repo = {
      findByIdIncludingDeleted: async () => current,
      setDeletedAt: async (_id: string, deletedAt: Date | null) => {
        current = { ...current, deletedAt }
        return current
      },
    }
    const deleted = await runSoftDelete(ADMIN, "a", repo, "Item", clock)
    expect(deleted.changed).toBe(true)
    expect(deleted.after.deletedAt).toEqual(FIXED_NOW)
    expect(deleted.after.status).toBe("PUBLISHED")

    const again = await runSoftDelete(ADMIN, "a", repo, "Item", clock)
    expect(again.changed).toBe(false)

    const restored = await runRestoreFromTrash(ADMIN, "a", repo, "Item")
    expect(restored.changed).toBe(true)
    expect(restored.after.deletedAt).toBeNull()
    expect(restored.after.status).toBe("PUBLISHED")
  })
})

describe("hard delete policy", () => {
  it("enforces ARCHIVED status and exact title match", () => {
    expect(() =>
      assertHardDeleteAllowed({
        status: "ARCHIVED",
        expectedTitle: "My Paper",
        confirmTitle: "My Paper",
      })
    ).not.toThrow()

    for (const status of ["DRAFT", "PUBLISHED"] as const) {
      expectServiceError(
        () =>
          assertHardDeleteAllowed({
            status,
            expectedTitle: "My Paper",
            confirmTitle: "My Paper",
          }),
        "CONFLICT"
      )
    }

    expectServiceError(
      () =>
        assertHardDeleteAllowed({
          status: "ARCHIVED",
          expectedTitle: "My Paper",
          confirmTitle: "my paper",
        }),
      "VALIDATION"
    )
  })

  it("translates P2003 FK restrict and P2025 concurrent delete errors", async () => {
    const base = {
      findByIdIncludingDeleted: async () => row("a", "ARCHIVED"),
      getConfirmationText: (r: TestRow) => r.title,
    }
    await expectServiceError(
      runHardDelete(
        ADMIN,
        { id: "a", confirmTitle: "Item a" },
        {
          ...base,
          deleteById: async () => {
            throw Object.assign(new Error("fk"), { code: "P2003" })
          },
        }
      ),
      "CONFLICT"
    )
    await expectServiceError(
      runHardDelete(
        ADMIN,
        { id: "a", confirmTitle: "Item a" },
        {
          ...base,
          deleteById: async () => {
            throw Object.assign(new Error("gone"), { code: "P2025" })
          },
        }
      ),
      "NOT_FOUND"
    )
  })
})

describe("reorder", () => {
  it("compacts orders densely with stable tie-breaking", () => {
    const result = normalizeReorderItems(
      ["a", "b", "c"],
      [
        { id: "c", order: 10 },
        { id: "a", order: 10 },
        { id: "b", order: 2 },
      ]
    )
    expect(result).toEqual([
      { id: "b", order: 0 },
      { id: "c", order: 1 },
      { id: "a", order: 2 },
    ])
  })

  it("rejects duplicate ids, foreign ids, and negative orders", () => {
    expectServiceError(
      () =>
        normalizeReorderItems(
          ["a"],
          [
            { id: "a", order: 0 },
            { id: "a", order: 1 },
          ]
        ),
      "VALIDATION"
    )
    expectServiceError(
      () => normalizeReorderItems(["a"], [{ id: "other", order: 0 }]),
      "NOT_FOUND"
    )
    expectServiceError(
      () => normalizeReorderItems(["a"], [{ id: "a", order: -1 }]),
      "VALIDATION"
    )
  })

  it("skips writes when relative subset order is unchanged", async () => {
    const applyOrders = vi.fn(async () => [])
    const noop = await runReorder(
      ADMIN,
      [
        { id: "b", order: 0 },
        { id: "c", order: 1 },
      ],
      { listActiveIds: async () => ["a", "b", "c"], applyOrders }
    )
    expect(noop.changed).toBe(false)
    expect(applyOrders).not.toHaveBeenCalled()

    const changed = await runReorder(
      ADMIN,
      [
        { id: "c", order: 0 },
        { id: "b", order: 1 },
      ],
      { listActiveIds: async () => ["a", "b", "c"], applyOrders }
    )
    expect(changed.changed).toBe(true)
    expect(applyOrders).toHaveBeenCalledOnce()
  })
})

describe("bulk transitions", () => {
  it("excludes already-in-target rows and computes shared nextStatus", () => {
    const plan = planBulkTransition(
      [row("a", "DRAFT"), row("b", "PUBLISHED"), row("c", "DRAFT")],
      ["a", "b", "c"],
      "PUBLISH"
    )
    expect(plan.toChange.map((r) => r.id)).toEqual(["a", "c"])
    expect(plan.unchangedIds).toEqual(["b"])
    expect(plan.nextStatus).toBe("PUBLISHED")
  })

  it("fails all-or-nothing if any id is missing, trashed, or archived-for-publish", () => {
    expectServiceError(
      () => planBulkTransition([row("a", "DRAFT")], ["a", "ghost"], "PUBLISH"),
      "NOT_FOUND"
    )
    expectServiceError(
      () =>
        planBulkTransition(
          [row("a", "DRAFT"), row("b", "DRAFT", { deletedAt: FIXED_NOW })],
          ["a", "b"],
          "PUBLISH"
        ),
      "NOT_FOUND"
    )
    expectServiceError(
      () =>
        planBulkTransition(
          [row("a", "DRAFT"), row("b", "ARCHIVED")],
          ["a", "b"],
          "PUBLISH"
        ),
      "CONFLICT"
    )
  })

  it("writes only changed rows via runBulkTransition", async () => {
    const updateManyStatus = vi.fn(
      async (ids: readonly string[], data: { status: Status }) =>
        ids.map((id) => row(id, data.status))
    )
    const result = await runBulkTransition(
      ADMIN,
      { ids: ["a", "b"], transition: "ARCHIVE" },
      {
        findManyByIds: async () => [row("a", "DRAFT"), row("b", "ARCHIVED")],
        updateManyStatus,
      }
    )
    expect(result.changedCount).toBe(1)
    expect(updateManyStatus).toHaveBeenCalledWith(["a"], { status: "ARCHIVED" })
  })

  it("bulk publish passes clock.now() only when changed rows lack publishedAt", async () => {
    type PubRow = LifecycleRow & { title: string; publishedAt: Date | null }
    const updateManyStatus = vi.fn(
      async (
        ids: readonly string[],
        data: { status: Status; publishedAt?: Date }
      ): Promise<PubRow[]> =>
        ids.map((id) => ({
          ...row(id, data.status),
          publishedAt: data.publishedAt ?? null,
        }))
    )
    const neverPublished: PubRow = { ...row("a", "DRAFT"), publishedAt: null }
    const previouslyPublished: PubRow = {
      ...row("b", "DRAFT"),
      publishedAt: new Date("2025-01-01T00:00:00.000Z"),
    }

    await runBulkTransition(
      ADMIN,
      { ids: ["a", "b"], transition: "PUBLISH" },
      {
        findManyByIds: async () => [neverPublished, previouslyPublished],
        updateManyStatus,
      },
      clock
    )
    expect(updateManyStatus).toHaveBeenCalledWith(["a", "b"], {
      status: "PUBLISHED",
      publishedAt: FIXED_NOW,
    })

    updateManyStatus.mockClear()
    await runBulkTransition(
      ADMIN,
      { ids: ["b"], transition: "PUBLISH" },
      {
        findManyByIds: async () => [previouslyPublished],
        updateManyStatus,
      },
      clock
    )
    expect(updateManyStatus).toHaveBeenCalledWith(["b"], {
      status: "PUBLISHED",
    })
  })
})
