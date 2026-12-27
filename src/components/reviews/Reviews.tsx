"use client";

import Link from "next/link";
import { ArrowRight, LoaderCircle, RotateCcw, Star } from "lucide-react";

import { useStore } from "@/components/store/StoreProvider";

export default function ReviewsSection() {
  const { reviews, reviewsError, reviewsLoading, refreshPublicReviews } = useStore();

  const publishedReviews = reviews
    .filter(
      (review) =>
        review.status === "APPROVED" &&
        (review.cleanedText || review.originalText).trim()
    )
    .slice(0, 3);

  return (
    <section className="bg-[#f7efe5] py-20 md:py-28">
      <div className="container-glaze">
        <div className="text-center">
          <p className="glaze-eyebrow mb-4 text-[var(--caramel)]">
            Kind words
          </p>

          <h2 className="glaze-section-title">
            Loved by{" "}
            <span className="font-script text-[var(--caramel)]">sweet</span>{" "}
            people.
          </h2>
        </div>

        {reviewsLoading ? (
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-72 animate-pulse rounded-[1.5rem] bg-[var(--vanilla)]"
              />
            ))}
          </div>
        ) : reviewsError ? (
          <div className="mx-auto mt-10 max-w-xl rounded-[1.5rem] border border-dashed border-[var(--cocoa)]/20 bg-[var(--vanilla)] px-6 py-10 text-center">
            <LoaderCircle size={22} className="mx-auto text-[var(--caramel)]" />
            <p className="mt-4 font-display text-2xl">
              We&apos;re refreshing the kind words.
            </p>
            <p className="mt-2 text-sm leading-6 text-[var(--cocoa)]/60">
              {reviewsError}
            </p>
            <button
              type="button"
              onClick={() => {
                void refreshPublicReviews();
              }}
              className="mt-5 inline-flex min-h-11 items-center gap-2 text-[9px] font-semibold uppercase tracking-[.14em] text-[var(--caramel)]"
            >
              <RotateCcw size={14} /> Try again
            </button>
          </div>
        ) : publishedReviews.length ? (
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {publishedReviews.map((review) => (
              <article
                key={review.id}
                className="rounded-2xl border border-[var(--cocoa)]/10 bg-[var(--vanilla)] p-5 md:rounded-[1.5rem] md:p-9"
              >
                <div className="flex gap-1 text-[var(--caramel)]">
                  {Array.from({ length: review.rating }).map((_, index) => (
                    <Star
                      key={index}
                      size={12}
                      className="md:h-3.5 md:w-3.5"
                      fill="currentColor"
                    />
                  ))}
                </div>

                <blockquote className="mt-4 font-display text-lg leading-snug md:mt-7 md:text-2xl md:leading-tight">
                  “{review.cleanedText || review.originalText}”
                </blockquote>

                <p className="mt-5 text-[8px] font-semibold uppercase tracking-[0.15em] text-[var(--cocoa)]/50 md:mt-8 md:tracking-[0.18em]">
                  — {review.displayName || review.customerName}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="mx-auto mt-10 max-w-xl rounded-[1.5rem] border border-dashed border-[var(--cocoa)]/20 bg-[var(--vanilla)] px-6 py-10 text-center">
            <p className="font-display text-2xl">
              Real customer reviews will appear here.
            </p>
            <p className="mt-2 text-sm leading-6 text-[var(--cocoa)]/60">
              Glaze only publishes genuine, moderated reviews from completed
              orders.
            </p>
          </div>
        )}

        {/* Always visible, independent of review status */}
        <div className="mt-10 flex justify-center">
          <Link
            href="/write-review"
            className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[var(--cocoa)] px-7 text-[10px] font-semibold uppercase tracking-[.14em] text-white transition hover:bg-[var(--caramel)]"
          >
            Write a review <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}