import { HeroSection } from "@/components/home/hero-section"
import { FeaturedCategories } from "@/components/home/featured-categories"
import { FeaturedProducts } from "@/components/home/featured-products"
import { Testimonials } from "@/components/home/testimonials"
import { WelcomePopup } from "@/components/home/welcome-popup"

export default function Home() {
  return (
    <>
      <WelcomePopup />
      <HeroSection />
      <FeaturedCategories />
      <FeaturedProducts />
      <Testimonials />
    </>
  )
}