import CrystalMarquee from "./CrystalMarquee";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { alternateCatalogBottles, catalogBottles } from "../data/site";

export default function CrystalCollection() {
  return (
    <section id="crystal" className="relative scroll-mt-24 py-20 sm:py-24 md:py-28">
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-0 -z-10 h-[480px] w-[90vw] max-w-4xl -translate-x-1/2 rounded-full bg-gold-300/5 blur-[130px]"
      />
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="The Crystal Collection"
          title="Bottles forged in crystal light"
          description="Crystal-crafted flacons moving in counter-flowing ocean currents. Hover to pause and tap Order Now on any fragrance."
        />
      </div>

      <div className="mt-10 space-y-6 sm:mt-14 sm:space-y-8">
        <Reveal>
          <CrystalMarquee items={catalogBottles} direction="right-to-left" />
        </Reveal>
        <Reveal delay={120}>
          <CrystalMarquee items={alternateCatalogBottles} direction="left-to-right" />
        </Reveal>
      </div>
    </section>
  );
}
