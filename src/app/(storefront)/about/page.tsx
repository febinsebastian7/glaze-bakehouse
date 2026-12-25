import Footer from "@/components/footer/Footer";
import Navbar from "@/components/navbar/Navbar";
import PageIntro from "@/components/storefront/PageIntro";

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main>
        <PageIntro
          eyebrow="Our Story"
          title={<>Baked from a dream, <span className="font-script text-[var(--caramel)]">made with love.</span></>}
        >
          A small passion that grew into the Glaze Bakehouse we are proud to share today.
        </PageIntro>

        <section className="container-glaze pb-16 md:pb-24">
          <article className="grid overflow-hidden rounded-[2rem] bg-[var(--sage)] md:grid-cols-[0.32fr_1fr]">
            <div className="flex min-h-44 flex-col justify-between bg-[var(--cocoa)] p-7 text-[var(--cream-light)] md:min-h-full md:p-10">
              <p className="glaze-eyebrow text-[var(--honey)]">Since April 2024</p>
              <p className="mt-10 font-display text-4xl leading-[0.88]">Our<br /><span className="font-script text-[var(--honey)]">Story.</span></p>
            </div>

            <div className="p-7 sm:p-9 md:p-12">
              <div className="max-w-2xl space-y-5 text-sm leading-7 text-[var(--cocoa)]/72">
                <p>Glaze Bakehouse began in April 2024, driven by a passion for baking and the dream of creating something of our own. What started as a love for desserts has grown into a brand where creativity meets craftsmanship.</p>
                <p>Every custom cake and dessert gives us an opportunity to explore new ideas and bring someone&apos;s vision to life. The trust our clients place in us and the creative freedom they give us have made this journey truly special.</p>
                <p>Today, we&apos;re grateful for how far we&apos;ve come and excited for everything that&apos;s yet to be created. At Glaze, every creation is made with passion, care and a little bit of love.</p>
              </div>
            </div>
          </article>
        </section>
      </main>
      <Footer />
    </>
  );
}
