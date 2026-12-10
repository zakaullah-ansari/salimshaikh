import { describe, expect, it } from "vitest"
import { ServiceError } from "../errors"
import { mapPrismaWriteError } from "./prisma-errors"

function prismaError(code: string, meta?: Record<string, unknown>) {
  return Object.assign(new Error(`Prisma ${code}`), {
    name: "PrismaClientKnownRequestError",
    code,
    clientVersion: "6.19.3",
    meta,
  })
}

describe("mapPrismaWriteError", () => {
  it("maps P2002 array targets to per-field CONFLICT errors", () => {
    const raw = prismaError("P2002", { target: ["slug"] })
    try {
      mapPrismaWriteError(raw, { entityLabel: "article" })
      expect.unreachable("should throw")
    } catch (error) {
      expect(error).toBeInstanceOf(ServiceError)
      const err = error as ServiceError
      expect(err.code).toBe("CONFLICT")
      expect(err.fieldErrors?.slug?.[0]).toMatch(/slug is already in use/i)
      expect(err.cause).toBe(raw)
    }
  })

  it("parses `_slug_key` index names from driver adapters", () => {
    try {
      mapPrismaWriteError(prismaError("P2002", { target: "Blog_slug_key" }), {
        entityLabel: "blog post",
      })
      expect.unreachable("should throw")
    } catch (error) {
      const err = error as ServiceError
      expect(err.code).toBe("CONFLICT")
      expect(err.fieldErrors).toHaveProperty("slug")
    }
  })

  it("uses custom uniqueMessages per field", () => {
    try {
      mapPrismaWriteError(prismaError("P2002", { target: ["doi"] }), {
        entityLabel: "publication",
        uniqueMessages: { doi: "A publication with this DOI already exists." },
      })
      expect.unreachable("should throw")
    } catch (error) {
      const err = error as ServiceError
      expect(err.safeMessage).toBe(
        "A publication with this DOI already exists."
      )
      expect(err.fieldErrors?.doi).toEqual([
        "A publication with this DOI already exists.",
      ])
    }
  })

  it("maps P2003 to CONFLICT and P2025 to NOT_FOUND", () => {
    expect(() =>
      mapPrismaWriteError(prismaError("P2003", { field_name: "imageId" }), {
        entityLabel: "media file",
      })
    ).toThrowError(expect.objectContaining({ code: "CONFLICT" }) as Error)

    try {
      mapPrismaWriteError(prismaError("P2025"), { entityLabel: "article" })
      expect.unreachable("should throw")
    } catch (error) {
      const err = error as ServiceError
      expect(err.code).toBe("NOT_FOUND")
      expect(err.safeMessage).toMatch(/^Article not found/)
    }
  })

  it("rethrows unknown Prisma codes and non-Prisma errors untouched", () => {
    const otherPrisma = prismaError("P1001")
    expect(() => mapPrismaWriteError(otherPrisma)).toThrow(otherPrisma)
    const plain = new Error("boom")
    expect(() => mapPrismaWriteError(plain)).toThrow(plain)
  })
})
