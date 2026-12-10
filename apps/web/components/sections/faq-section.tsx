import Link from "next/link"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { ArrowRightIcon, MessageCircleQuestionIcon } from "lucide-react"

import { SectionHeading } from "@/components/section-heading"
import {
  faqs as defaultFaqs,
  scholarLink as defaultScholarLink,
  type FaqItem,
  type SocialLink,
} from "@/data/profile"

interface FaqSectionProps {
  faqs?: readonly FaqItem[]
  scholarLink?: SocialLink
}

/**
 * UIAble FAQ split: sticky intro + direct CTA card on the left, Maia Base UI
 * Accordion on the right.
 */
export function FaqSection({
  faqs = defaultFaqs,
  scholarLink = defaultScholarLink,
}: FaqSectionProps) {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="flex flex-col gap-8 lg:sticky lg:top-28 lg:col-span-5">
          <SectionHeading
            id="faq-heading"
            eyebrow="Common Questions"
            title="Answers on research,"
            mutedTitle="credentials & teaching."
            description="Quick reference for academic peers, prospective researchers, and collaborators."
          />

          <Card className="rounded-3xl bg-linear-to-br from-primary-soft via-card to-card shadow-sm [--card-spacing:--spacing(6)]">
            <CardContent className="flex flex-col items-start gap-4">
              <span
                aria-hidden="true"
                className="flex size-11 items-center justify-center rounded-xl bg-card text-primary-strong shadow-xs"
              >
                <MessageCircleQuestionIcon className="size-5" />
              </span>
              <div className="space-y-1.5">
                <h3 className="font-heading text-base font-semibold text-foreground">
                  Looking for full bibliographic records?
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Co-authors, DOIs, and complete citation details are indexed on
                  Google Scholar, or reach out directly for collaboration.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Button
                  size="sm"
                  render={
                    <a
                      href={scholarLink.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                  className="rounded-full px-4"
                  nativeButton={false}
                >
                  Open Google Scholar
                  <ArrowRightIcon
                    data-icon="inline-end"
                    className="rtl:rotate-180"
                  />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  render={<Link href="#contact" />}
                  className="rounded-full bg-card px-4"
                  nativeButton={false}
                >
                  Contact
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          {faqs.length === 0 ? (
            <Card className="rounded-3xl shadow-xs">
              <CardContent className="p-6 text-sm leading-relaxed text-muted-foreground">
                No published FAQs yet. Use the contact section to reach the
                department directly.
              </CardContent>
            </Card>
          ) : (
            <Accordion
              defaultValue={faqs[0] ? [faqs[0].id] : []}
              className="gap-3 rounded-none border-0 bg-transparent"
            >
              {faqs.map((item, index) => (
                <AccordionItem
                  key={item.id}
                  value={item.id}
                  className="overflow-hidden rounded-2xl border border-foreground/8 bg-card px-2 shadow-xs not-last:border-b data-open:border-primary/20 data-open:bg-card data-open:shadow-sm"
                >
                  <AccordionTrigger className="gap-4 p-4 text-start font-heading text-base font-semibold text-foreground hover:no-underline sm:p-5">
                    <span className="flex items-start gap-3.5">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 text-xs font-semibold text-primary-strong tabular-nums"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span>{item.question}</span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="px-4 text-sm leading-relaxed text-muted-foreground sm:px-5">
                    <div className="ps-0 sm:ps-7">{item.answer}</div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </div>
      </div>
    </section>
  )
}
