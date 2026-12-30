tsximport { useState } from "react";

const links = [
  { label: "Home", href: "#home" },
  { label: "Cakes", href: "#cakes" },
  { label: "Daily Specials", href: "#specials" },
  { label: "Testimonials", href: "#testimonials" },
  { label: "FAQs", href: "#faqs" },
  { label: "Contact", href: "#contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-[#fffaf3] shadow-sm">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <a href="#home" className="leading-tight">
          <span className="block text-xl font-bold text-[#5b3a29]">
            Valerias Bakery
          </span>
          <span className="block text-xs italic text-[#8a6248]">
            delight in every bite!
          </span>
        </a>

        <div className="hidden items-center gap-6 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#5b3a29] hover:text-[#a9714b]"
            >
              {link.label}
            </a>
          ))}
          <a
            href="https://wa.me/254706379468"
            target="_blank"
            rel="noreferrer"
            className="rounded-full bg-[#5b3a29] px-4 py-2 text-sm font-semibold text-white"
          >
            Order Now
          </a>
        </div>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="text-2xl text-[#5b3a29] md:hidden"
          aria-label="Toggle menu"
        >
          {open ? "×" : "☰"}
        </button>
      </nav>

      {open && (
        <div className="space-y-3 px-4 pb-4 md:hidden">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block text-sm font-medium text-[#5b3a29]"
            >
              {link.label}
            </a>
          ))}
          <a
            href="https://wa.me/254706379468"
            target="_blank"
            rel="noreferrer"
            className="block rounded-full bg-[#5b3a29] px-4 py-2 text-center text-sm font-semibold text-white"
          >
            Order Now
          </a>
        </div>
      )}
    </header>
  );
}
