import Footer from "@/components/footer/Footer";
import Navbar from "@/components/navbar/Navbar";
import PageIntro from "@/components/storefront/PageIntro";

const contacts = [
  {
    label: "WhatsApp",
    value: "+91 98442 22587",
    description: "Chat with us about orders, custom cakes and enquiries.",
    href: "https://wa.me/919844222587",
    action: "Message us",
  },
  {
    label: "Email",
    value: "glazebakehouse2022@gmail.com",
    description: "Drop us an email for enquiries and collaborations.",
    href: "mailto:glazebakehouse2022@gmail.com",
    action: "Send an email",
  },
  {
    label: "Instagram",
    value: "@glaze_bakehouse_",
    description: "Follow our latest creations, updates and fresh bakes.",
    href: "https://www.instagram.com/glaze_bakehouse_/",
    action: "Visit Instagram",
  },
];

export default function ContactPage() {
  return (
    <>
      <Navbar />

      <main>
        <PageIntro
          eyebrow="Contact"
          title={
            <>
              Let’s make something{" "}
              <span className="font-script text-[var(--caramel)]">
                lovely.
              </span>
            </>
          }
        >
          Have a question, an idea for a custom cake, or simply craving
          something sweet? We’d love to hear from you.
        </PageIntro>

        <section className="container-glaze grid gap-4 pb-16 md:grid-cols-3">
          {contacts.map((contact) => (
            <div
              key={contact.label}
              className="flex flex-col rounded-[1.5rem] bg-[var(--cream-light)] p-7"
            >
              <p className="glaze-eyebrow text-[var(--caramel)]">
                {contact.label}
              </p>

              <p className="mt-5 break-words font-display text-2xl">
                {contact.value}
              </p>

              <p className="mt-3 flex-1 text-sm leading-6 text-[var(--cocoa)]/60">
                {contact.description}
              </p>

              <a
                href={contact.href}
                target={contact.label === "Instagram" ? "_blank" : undefined}
                rel={
                  contact.label === "Instagram"
                    ? "noopener noreferrer"
                    : undefined
                }
                className="mt-7 inline-flex w-fit items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-[var(--caramel)] transition-opacity hover:opacity-70"
              >
                {contact.action}
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          ))}
        </section>
      </main>

      <Footer />
    </>
  );
}