import { describe, expect, it } from "vitest"

import type { Publication } from "../../../../apps/web/data/profile"
import {
  buildPersonJsonLd,
  buildScholarlyArticlesJsonLd,
  personJsonLdId,
  serializeJsonLd,
} from "../../../../apps/web/lib/public/seo"
import {
  createBaselineHome,
  mapPublicationRecord,
  scholarTitleSearchUrl,
  type IsoSerialized,
} from "../../../../apps/web/lib/public/view-model"
import type { Publication as PublicationRecord } from "@workspace/schemas"

const SITE = "https://salim.example"

function homeWith(publications: Publication[]) {
  const home = createBaselineHome(`${SITE}/`)
  home.publications = publications
  return home
}

function pub(overrides: Partial<Publication> = {}): Publication {
  return {
    id: "p1",
    title: "A Verified Paper",
    venue: "Biomedical Signal Processing and Control",
    publisher: "Elsevier",
    year: 2023,
    isReview: false,
    topics: ["Dengue Prediction", "Recommender Systems"],
    scholarUrl: scholarTitleSearchUrl("A Verified Paper"),
    ...overrides,
  }
}

type Node = Record<string, unknown>
const graphOf = (home: ReturnType<typeof homeWith>) =>
  buildScholarlyArticlesJsonLd(home)!["@graph"] as Node[]

describe("ScholarlyArticle JSON-LD", () => {
  it("emits nothing when there are no publications", () => {
    expect(buildScholarlyArticlesJsonLd(homeWith([]))).toBeNull()
  })

  it("links the owner to the site-wide Person node by @id", () => {
    const home = homeWith([pub()])
    const personId = personJsonLdId(SITE)
    expect(personId).toBe(`${SITE}/#person`)
    expect(buildPersonJsonLd(home)["@id"]).toBe(personId)

    const [article] = graphOf(home)
    expect(article).toMatchObject({
      "@type": "ScholarlyArticle",
      name: "A Verified Paper",
      author: [{ "@id": personId }],
      datePublished: "2023",
      isPartOf: {
        "@type": "CreativeWork",
        name: "Biomedical Signal Processing and Control",
      },
      publisher: { "@type": "Organization", name: "Elsevier" },
      keywords: "Dengue Prediction, Recommender Systems",
    })
  })

  it("never presents a Scholar search URL as the article url, and omits absent fields", () => {
    const [article] = graphOf(
      homeWith([pub({ publisher: undefined, topics: [], isReview: true })])
    )
    expect(article).not.toHaveProperty("url")
    expect(article).not.toHaveProperty("sameAs")
    expect(article).not.toHaveProperty("identifier")
    expect(article).not.toHaveProperty("publisher")
    expect(article).not.toHaveProperty("keywords")
    expect(article!.genre).toBe("Review article")
  })

  it("uses a real publisher record URL when there is no DOI", () => {
    const [article] = graphOf(
      homeWith([pub({ scholarUrl: "https://publisher.example.org/article/1" })])
    )
    expect(article!.url).toBe("https://publisher.example.org/article/1")
  })

  it("prefers the DOI for url/sameAs and exposes it as a PropertyValue identifier", () => {
    const [article] = graphOf(
      homeWith([
        pub({
          doi: "10.1016/j.bspc.2023.104849",
          scholarUrl: "https://doi.org/10.1016/j.bspc.2023.104849",
        }),
      ])
    )
    expect(article).toMatchObject({
      url: "https://doi.org/10.1016/j.bspc.2023.104849",
      sameAs: "https://doi.org/10.1016/j.bspc.2023.104849",
      identifier: {
        "@type": "PropertyValue",
        propertyID: "DOI",
        value: "10.1016/j.bspc.2023.104849",
      },
    })
  })

  it("keeps listed co-authors verbatim and links only the owner's name forms", () => {
    const personRef = { "@id": personJsonLdId(SITE) }
    for (const ownerSpelling of [
      "Salim G. Shaikh",
      "Salim Shaikh",
      "S. G. Shaikh",
      "SG Shaikh",
      "Shaikh, S. G.",
      "Dr. Salim G. Shaikh",
    ]) {
      const [article] = graphOf(
        homeWith([pub({ authors: ["A. Coauthor", ownerSpelling] })])
      )
      expect(article!.author).toEqual([
        { "@type": "Person", name: "A. Coauthor" },
        personRef,
      ])
    }

    const [unmatched] = graphOf(
      homeWith([pub({ authors: ["A. Coauthor", "Salim Khan"] })])
    )
    expect(unmatched!.author).toEqual([
      { "@type": "Person", name: "A. Coauthor" },
      { "@type": "Person", name: "Salim Khan" },
    ])
  })

  it("covers every baseline publication and stays HTML-safe when serialized", () => {
    const home = createBaselineHome(SITE)
    const graph = graphOf(home)
    expect(graph).toHaveLength(home.publications.length)
    for (const node of graph) expect(node).not.toHaveProperty("url")

    home.publications = [pub({ title: "</script><script>alert(1)</script>" })]
    expect(serializeJsonLd(buildScholarlyArticlesJsonLd(home)!)).not.toContain(
      "</script>"
    )
  })
})

describe("mapPublicationRecord DOI exposure", () => {
  const record = {
    id: "00000000-0000-4000-8000-000000000001",
    slug: "a-verified-paper",
    title: "A Verified Paper",
    venue: "Venue",
    publisher: null,
    year: 2023,
    isReview: false,
    topics: [],
    authors: [],
    doi: "doi:10.1000/xyz.123",
    url: null,
    scholarUrl: null,
  } as unknown as IsoSerialized<PublicationRecord>

  it("exposes the bare DOI only when it is usable", () => {
    expect(mapPublicationRecord(record).doi).toBe("10.1000/xyz.123")
    expect(mapPublicationRecord({ ...record, doi: null }).doi).toBeUndefined()
    expect(
      mapPublicationRecord({ ...record, doi: "10.1000/<bad>" }).doi
    ).toBeUndefined()
  })
})
