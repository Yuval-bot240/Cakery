export default function Hero() {
  return (
    <section id="home" className="bg-[#fffaf3] px-4 py-16 text-center">
      <div className="mx-auto max-w-3xl">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-[#a9714b]">
          Valerias Bakery
        </p>
        <h1 className="text-4xl font-bold leading-tight text-[#5b3a29] md:text-6xl">
          Delight in every bite!
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#7a5a44] md:text-lg">
          Fresh custom cakes made to order for birthdays, celebrations,
          and sweet everyday moments.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <a
            href="https://wa.me/254706379468"
            target="_blank"
            rel="noreferrer"
            className="rounded-full bg-[#5b3a29] px-6 py-3 font-semibold text-white"
          >
            Order a Cake
          </a>
          <a
            href="#specials"
            className="rounded-full border border-[#5b3a29] px-6 py-3 font-semibold text-[#5b3a29]"
          >
            View Daily Specials
          </a>
        </div>
        <p className="mt-6 text-sm italic text-[#8a6248]">
          1.5kg celebration cakes from KSh 3,000
        </p>
      </div>
    </section>
  );
}
