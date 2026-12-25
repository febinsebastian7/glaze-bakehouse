import Image from "next/image";

import Footer from "@/components/footer/Footer";
import Navbar from "@/components/navbar/Navbar";
import PageIntro from "@/components/storefront/PageIntro";

export default function FounderPage() {
  return (
    <>
      <Navbar />
      <main>
        <PageIntro
          eyebrow="Meet the Owner"
          title={<>A baker&apos;s dream, <span className="font-script text-[var(--caramel)]">made real.</span></>}
        >
          Meet the person whose care, creativity and love for baking shape every Glaze Bakehouse creation.
        </PageIntro>

        <section className="container-glaze grid items-start gap-8 pb-16 md:grid-cols-[0.8fr_1.2fr] md:gap-12 md:pb-24">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2rem] bg-[var(--cream-light)] shadow-[0_18px_42px_rgba(74,46,28,0.12)] md:sticky md:top-28">
            <Image
              src="/images/founder/owner.jpeg"
              alt="Thejini Yeshwin, founder of Glaze Bakehouse, holding a custom cake"
              fill
              priority
              sizes="(min-width: 768px) 36vw, 92vw"
              className="object-cover object-center"
            />
          </div>

          <article className="rounded-[2rem] bg-[var(--cream-light)] p-7 sm:p-9 md:p-12">
            <p className="glaze-eyebrow text-[var(--caramel)]">Meet the Owner</p>
            <h1 className="mt-4 font-display text-4xl leading-[0.9] sm:text-5xl">
              Thejini <span className="font-script text-[var(--caramel)]">Yeshwin</span>
            </h1>
            <p className="mt-4 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--cocoa)]/55">
              Founder &amp; Creative Force, Glaze Bakehouse
            </p>

            <div className="mt-8 space-y-5 text-sm leading-7 text-[var(--cocoa)]/68">
              <p>Glaze Bakehouse began in April 2024 as Thejini Yeshwin&apos;s dream—driven by a deep passion for baking and the desire to build something truly her own. What started as a simple love for desserts has grown, through her dedication and vision, into a brand where creativity meets craftsmanship.</p>
              <p>Every custom cake and dessert is a chance for Thejini to explore new ideas and bring someone&apos;s vision to life. The trust her clients place in her—and the creative freedom they give her—have made this journey from a small passion to a thriving bakehouse deeply personal and truly special.</p>
              <p>Today, Thejini is grateful for how far she has brought Glaze Bakehouse and excited for everything still to come. Because at Glaze, every creation is still made the same way it began: with passion, care, and a little bit of love.</p>
            </div>
          </article>
        </section>
      </main>
      <Footer />
    </>
  );
}
