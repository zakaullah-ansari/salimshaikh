import type { PrismaClient } from "./client"
import type { Prisma } from "./generated/prisma/client"
import type {
  SeedAdminDelegate,
  SeedCollectionDelegate,
  SeedDbClient,
  SeedSingletonDelegate,
  SeedTxClient,
} from "./seed-plan"

/**
 * Adapts Prisma's overloaded `$transaction` + generic model delegates to the
 * narrow structural `SeedDbClient` port (same `ContentClient` / `getDelegate`
 * pattern used by `@workspace/services`). Write payloads in `seed-plan.ts` are
 * checked with `satisfies Prisma.*CreateManyInput` / `*UncheckedCreateInput`.
 */
function toSeedTx(tx: Prisma.TransactionClient): SeedTxClient {
  const singleton = (
    create: (data: Record<string, unknown>) => Promise<{ key: string }>,
    findUnique: (key: string) => Promise<{ key: string } | null>
  ): SeedSingletonDelegate => ({
    findUnique: ({ where }) => findUnique(where.key),
    create: ({ data }) => create(data),
  })

  const collection = <TRow extends object>(
    findMany: (select?: Record<string, true>) => Promise<TRow[]>,
    createMany: (
      data: Record<string, unknown>[],
      skipDuplicates: boolean
    ) => Promise<{ count: number }>
  ): SeedCollectionDelegate<TRow> => ({
    findMany: (args) => findMany(args?.select),
    createMany: (args) => createMany(args.data, args.skipDuplicates ?? false),
  })

  const admin: SeedAdminDelegate = {
    findUnique: ({ where }) =>
      tx.admin.findUnique({
        where: { email: where.email },
        select: { id: true },
      }),
    create: ({ data }) => tx.admin.create({ data, select: { id: true } }),
    count: () => tx.admin.count(),
  }

  return {
    $executeRaw: (strings, ...values) =>
      tx.$executeRaw(strings, ...values) as Promise<number>,
    profile: singleton(
      (data) =>
        tx.profile.create({
          data: data as unknown as Prisma.ProfileUncheckedCreateInput,
          select: { key: true },
        }),
      (key) => tx.profile.findUnique({ where: { key }, select: { key: true } })
    ),
    settings: singleton(
      (data) =>
        tx.settings.create({
          data: data as unknown as Prisma.SettingsUncheckedCreateInput,
          select: { key: true },
        }),
      (key) => tx.settings.findUnique({ where: { key }, select: { key: true } })
    ),
    admin,
    publication: collection(
      async (select) => {
        void select
        return tx.publication.findMany({
          select: { slug: true, title: true },
        })
      },
      (data, skipDuplicates) =>
        tx.publication.createMany({
          data: data as unknown as Prisma.PublicationCreateManyInput[],
          skipDuplicates,
        })
    ),
    specialization: collection(
      async (select) => {
        void select
        return tx.specialization.findMany({
          select: { slug: true, title: true },
        })
      },
      (data, skipDuplicates) =>
        tx.specialization.createMany({
          data: data as unknown as Prisma.SpecializationCreateManyInput[],
          skipDuplicates,
        })
    ),
    teaching: collection(
      async (select) => {
        void select
        return tx.teaching.findMany({ select: { title: true } })
      },
      (data, skipDuplicates) =>
        tx.teaching.createMany({
          data: data as unknown as Prisma.TeachingCreateManyInput[],
          skipDuplicates,
        })
    ),
    education: collection(
      async (select) => {
        void select
        return tx.education.findMany({
          select: { degree: true, institution: true, year: true },
        })
      },
      (data, skipDuplicates) =>
        tx.education.createMany({
          data: data as unknown as Prisma.EducationCreateManyInput[],
          skipDuplicates,
        })
    ),
    faq: collection(
      async (select) => {
        void select
        return tx.faq.findMany({ select: { question: true } })
      },
      (data, skipDuplicates) =>
        tx.faq.createMany({
          data: data as unknown as Prisma.FaqCreateManyInput[],
          skipDuplicates,
        })
    ),
  }
}

export function createPrismaSeedDb(db: PrismaClient): SeedDbClient {
  return {
    $transaction: (run) => db.$transaction((tx) => run(toSeedTx(tx))),
  }
}
