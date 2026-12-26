"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

const questions = [
  { question: "How early should customers place an order?", answer: "Please allow 2–3 days for custom cakes and 5–7 days for custom cakes including fondant work." },
  { question: "Do you offer delivery?", answer: "We do not offer delivery. Orders are available for self-pickup, or you can arrange Rapido pickup." },
  { question: "Can customers customise their cakes?", answer: "Yes. Send us a reference image and tell us about the celebration, and we will work with you on the design." },
  { question: "What payment methods do you accept?", answer: "We accept UPI and cards." },
  { question: "How should cakes be stored?", answer: "Buttercream cakes can be kept at room temperature for up to 6–8 hours. Whipped cream cakes should be refrigerated." },
  { question: "Do you offer eggless cakes and desserts?", answer: "Yes. We customise according to each client’s preference, and almost 90% of our cakes and desserts are eggless." },
  { question: "Do you bake from scratch?", answer: "Yes. We bake from scratch, including the fillings. We do not use premixes, ready-made fillings, essence, or artificial flavours." },
];

export default function FAQSection() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className="py-20 md:py-28">
      <div className="container-glaze">
        <div className="grid gap-12 md:grid-cols-[0.7fr_1.3fr]">
          <div>
            <p className="glaze-eyebrow mb-4 text-[var(--caramel)]">
              Need to know
            </p>

            <h2 className="glaze-section-title">
              Frequently
              <br />
              asked{" "}
              <span className="font-script text-[var(--caramel)]">
                things.
              </span>
            </h2>
          </div>

          <div className="border-t border-[var(--cocoa)]/15">
            {questions.map(({ question, answer }, index) => (
              <div
                key={question}
                className="border-b border-[var(--cocoa)]/15"
              >
                <button
                  onClick={() =>
                    setOpen(open === index ? null : index)
                  }
                  className="flex w-full items-center justify-between py-6 text-left"
                >
                  <span className="font-display text-xl md:text-2xl">
                    {question}
                  </span>

                  <Plus
                    size={18}
                    className={`transition-transform ${
                      open === index ? "rotate-45" : ""
                    }`}
                  />
                </button>

                <div
                  className={`grid transition-all duration-300 ${
                    open === index
                      ? "grid-rows-[1fr] pb-6"
                      : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden text-sm leading-7 text-[var(--cocoa)]/60">
                    {answer}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
