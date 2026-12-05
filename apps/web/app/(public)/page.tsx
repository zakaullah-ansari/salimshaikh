import { AboutSection } from "@/components/sections/about-section"
import { ContactSection } from "@/components/sections/contact-section"
import { FaqSection } from "@/components/sections/faq-section"
import { HeroSection } from "@/components/sections/hero-section"
import { MethodologySection } from "@/components/sections/methodology-section"
import { PublicationsSection } from "@/components/sections/publications-section"
import { ResearchSection } from "@/components/sections/research-section"
import { TeachingSection } from "@/components/sections/teaching-section"

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <AboutSection />
      <ResearchSection />
      <PublicationsSection />
      <MethodologySection />
      <TeachingSection />
      <FaqSection />
      <ContactSection />
    </>
  )
}
