import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function FounderSection() {
  return (
    <section className="py-20 md:py-28">
      <div className="container-glaze">
        <div className="grid items-center gap-10 md:grid-cols-[0.9fr_1.1fr] md:gap-14">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2rem] bg-[var(--cream-light)] shadow-[0_18px_42px_rgba(74,46,28,0.12)]">
            <Image
              src="/images/founder/owner.jpeg"
              alt="Thejini Yeshwin, founder of Glaze Bakehouse, holding a custom cake"
              fill
              sizes="(min-width: 768px) 38vw, 92vw"
              className="object-cover object-center"
            />
          </div>

          <div>
            <p className="glaze-eyebrow mb-5 text-[var(--caramel)]">
              Meet the Owner
            </p>

            <h2 className="font-display text-[clamp(3rem,6vw,5.5rem)] leading-[0.84] tracking-[-0.045em]">
              Thejini
              <br />
              <span className="font-script text-[var(--sage)]">Yeshwin</span>
            </h2>

            <p className="mt-5 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--cocoa)]/55">
              Founder &amp; Creative Force, Glaze Bakehouse
            </p>

            <p className="mt-7 max-w-lg text-sm leading-7 text-[var(--cocoa)]/65">
              Glaze Bakehouse began in April 2024 as Thejini Yeshwin&apos;s dream—driven by a deep passion for baking and the desire to build something truly her own.
            </p>

            <Link
              href="/founder"
              className="mt-8 inline-flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--cocoa)] transition-colors hover:text-[var(--caramel)]"
            >
              Meet Thejini
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
