"use client";

import SectionHeading from "./SectionHeading";
import Reveal from "./Reveal";
import Button from "./Button";
import { usePayment } from "./PaymentProvider";

export default function LifestyleGallery() {
  const { openPayment } = usePayment();

  return (
    <section className="relative px-5 py-20 sm:px-8 md:py-28">
      <div className="mx-auto max-w-7xl">
        <SectionHeading
          eyebrow="Luxury Editorial & Studio"
          title="Crafted for moments by the sea"
          description="Authentic studio craftsmanship meets golden-hour coastal living — explore our signature Eau de Parfum campaign."
        />

        <div className="grid gap-6 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <article className="group glass relative flex h-full flex-col overflow-hidden rounded-[28px] transition-all duration-500 hover:border-gold-300/45 hover:shadow-gold">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <img
                  src="/images/lifestyle-coastal-yacht.jpg"
                  alt="The Ocean Perfumes signature trio on a brushed brass tray overlooking the twilight sea"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ocean-950/90 via-ocean-950/20 to-transparent" />
                <span className="absolute left-5 top-5 rounded-full border border-gold-300/45 bg-ocean-950/75 px-3.5 py-1.5 text-[10px] font-bold tracking-[0.26em] text-gold-200 uppercase backdrop-blur-md">
                  Campaign Lookbook
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                <div>
                  <h3 className="font-serif text-2xl font-semibold text-pearl sm:text-3xl">
                    Coastal Horizon Trio
                  </h3>
                  <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-mist sm:text-base">
                    From crisp sapphire mornings to warm amber evenings — three distinct maritime chapters curated on brushed brass and ocean teak.
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button href="/collection#products" className="px-6 py-3 text-xs">
                    Shop Signature Trio
                  </Button>
                </div>
              </div>
            </article>
          </Reveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <Reveal delay={120}>
              <article className="group glass relative overflow-hidden rounded-[28px] transition-all duration-500 hover:border-gold-300/45 hover:shadow-gold">
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <img
                    src="/images/lifestyle-fragrance-ritual.jpg"
                    alt="Applying luxury Eau de Parfum mist at dusk on an oceanfront stone terrace"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ocean-950/90 via-ocean-950/25 to-transparent" />
                  <div className="absolute inset-x-5 bottom-5">
                    <p className="text-[10px] font-bold tracking-[0.28em] text-gold-300 uppercase">
                      The Evening Ritual
                    </p>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-pearl">
                      Luminous Sea Mist at Dusk
                    </h3>
                  </div>
                </div>
              </article>
            </Reveal>

            <Reveal delay={220}>
              <article className="group glass relative overflow-hidden rounded-[28px] transition-all duration-500 hover:border-gold-300/45 hover:shadow-gold">
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <img
                    src="/images/studio-signature-splash.jpg"
                    alt="Sculpted crystal and champagne-gold perfume flacon rising from ocean water splashes"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ocean-950/92 via-ocean-950/25 to-transparent" />
                  <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.28em] text-gold-300 uppercase">
                        Studio Atelier
                      </p>
                      <h3 className="mt-1 font-serif text-xl font-semibold text-pearl">
                        Pure Crystal & Gold Craft
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPayment()}
                      className="button-gold hover:button-gold-hover shrink-0 rounded-full px-4 py-2 text-[10px] font-bold tracking-[0.16em] uppercase cursor-pointer"
                    >
                      Order
                    </button>
                  </div>
                </div>
              </article>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
