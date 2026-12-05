import { Badge } from "@workspace/ui/components/badge"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Code2Icon,
  CpuIcon,
  DatabaseIcon,
  GraduationCapIcon,
  NetworkIcon,
  type LucideIcon,
} from "lucide-react"

import { SectionHeading } from "@/components/section-heading"
import { courses, profile, type CourseCategory } from "@/data/profile"

const categoryMeta: Record<
  CourseCategory,
  { icon: LucideIcon; blurb: string }
> = {
  "Data & Information": {
    icon: DatabaseIcon,
    blurb: "Data organization, structures & retrieval",
  },
  Systems: {
    icon: CpuIcon,
    blurb: "Operating systems & machine architecture",
  },
  Networks: {
    icon: NetworkIcon,
    blurb: "Computer & wireless sensor networks",
  },
  Programming: {
    icon: Code2Icon,
    blurb: "Object-oriented & systems programming",
  },
}

const categories = Object.keys(categoryMeta) as CourseCategory[]

/**
 * UIAble split layout paired with the Maia teaching container:
 * semantic <ul> with divide-y and py-4 rows, numbered entries, soft rounded-xl
 * icon chips, and rounded-full category badges.
 */
export function TeachingSection() {
  return (
    <section
      id="teaching"
      aria-labelledby="teaching-heading"
      className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="flex flex-col gap-8 lg:col-span-5">
          <SectionHeading
            id="teaching-heading"
            eyebrow="Teaching & Mentorship"
            title="Strong computing foundations"
            mutedTitle="for the AIML curriculum."
            description={`Classroom instruction across ${courses.length} core computer science subjects at ${profile.institutionShort}, connecting systems fundamentals with modern AI & ML.`}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {categories.map((category) => {
              const { icon: Icon, blurb } = categoryMeta[category]
              const count = courses.filter(
                (course) => course.category === category
              ).length

              return (
                <div
                  key={category}
                  className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-xs ring-1 ring-foreground/8"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      aria-hidden="true"
                      className="flex size-9 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"
                    >
                      <Icon className="size-4.5" />
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                      {String(count).padStart(2, "0")}{" "}
                      {count === 1 ? "course" : "courses"}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      {category}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {blurb}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <GraduationCapIcon
              aria-hidden="true"
              className="size-5 shrink-0 text-primary-strong"
            />
            <span>
              {profile.departmentShort} &middot; {profile.institutionShort}, New
              Panvel
            </span>
          </div>
        </div>

        <Card className="rounded-3xl shadow-sm [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(7)] lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="font-heading text-xl font-semibold">
                Courses Taught
              </CardTitle>
              <Badge
                variant="secondary"
                className="h-auto rounded-full bg-primary-soft px-3 py-1 font-semibold text-primary-strong"
              >
                {String(courses.length).padStart(2, "0")} Courses
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {courses.map((course, index) => {
                const Icon = categoryMeta[course.category].icon

                return (
                  <li
                    key={course.id}
                    className="flex items-center justify-between gap-4 py-4 first:pt-1 last:pb-1"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        aria-hidden="true"
                        className="hidden w-5 shrink-0 text-xs font-semibold text-muted-foreground tabular-nums sm:inline"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"
                      >
                        <Icon className="size-5" />
                      </span>
                      <span className="font-heading text-base font-medium text-foreground">
                        {course.title}
                      </span>
                    </div>
                    <Badge
                      variant="secondary"
                      className="h-auto shrink-0 rounded-full px-2.5 py-1 text-xs font-medium"
                    >
                      {course.category}
                    </Badge>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
