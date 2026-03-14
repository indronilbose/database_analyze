import { Facebook, Instagram, Linkedin, Mail, MapPin, Phone } from "lucide-react";
import React from 'react';
import logo from "../../public/cxo_nexus_logo.png";

const Footer = () => {

  const [hoveredItem, setHoveredItem] = React.useState<string | null>(null);

  const splitIntoSpans = (text: string, itemId: string) => {
    const chars = text.split('');
    let charIndex = 0;

    return chars.map((char, index) => {
      if (char === ' ') {
        return <span key={index}>&nbsp;</span>;
      }

      const currentCharIndex = charIndex;
      charIndex++;

      return (
        <span
          key={index}
          className="inline-block transition-colors duration-200"
          style={{
            color: hoveredItem === itemId ? '#FD8100' : '',
            transitionDelay: hoveredItem === itemId ? `${currentCharIndex * 30}ms` : '0ms'
          }}
        >
          {char}
        </span>
      );
    });
  };

  const footerLinks = {
    Product: [
      { name: "Features", href: "/#features" },
      { name: "Pricing", href: "/#pricing" },
      { name: "Integrations", href: "/#integrations" },
    ],
    Company: [
      { name: "About Us", href: "/about" },
      { name: "Blog", href: "/blog" },
      { name: "Contact", href: "/contact-us" }
    ],
    Legal: [
      { name: "Privacy Policy", href: "/privacy-policy" },
      { name: "Terms of Service", href: "/terms-of-service" },
      { name: "Cookie Policy", href: "/cookie-policy" },
    ],
  };

  const socialLinks = [
    { icon: Facebook, href: "https://www.facebook.com/AssimilateTechnologies", label: "Facebook" },
    { icon: Linkedin, href: "https://www.linkedin.com/company/assimilate-technologies/", label: "LinkedIn" },
    { icon: Instagram, href: "https://www.instagram.com/assimilate.technologies", label: "Instagram" },
  ];

  return (
    <footer className="bg-gradient-to-b from-[#003459] to-[#001f33] text-white pt-20 pb-10">
      <div className="container mx-auto px-6">
        <div className="grid md:grid-cols-2 lg:grid-cols-6 gap-12 mb-16">

          <div className="lg:col-span-2">
            <img src={logo} alt="Geneilytics" className="h-14 w-auto mb-6 object-contain" />
            <p className="text-white/70 mb-6 leading-relaxed">
              Transforming data into intelligent insights with the power of conversational AI.
            </p>
            <div className="flex space-x-4">
              {socialLinks.map((social, index) => (
                <a
                  key={index}
                  href={social.href}
                  className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all hover:scale-105"
                  aria-label={social.label}
                >
                  <social.icon className="w-5 h-5" />
                </a>
              ))}
            </div>
          </div>

          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h4 className="font-bold text-lg mb-4">{category}</h4>
              <ul className="space-y-3">
                {links.map((link, index) => {
                  const itemId = `${category}-${index}`;
                  return (
                    <li key={index}>
                      {link.name === "Contact" ? (
                        <button
                          onClick={() => (window.location.href = "https://app-geneilytics.assimilate.co.in/contact-us")}
                          onMouseEnter={() => setHoveredItem(itemId)}
                          onMouseLeave={() => setHoveredItem(null)}
                          className="text-white/70 hover:text-white transition-all hover:translate-x-1 inline-block"
                        >
                          {splitIntoSpans(link.name, itemId)}
                        </button>
                      ) :
                        ["/#features", "/#pricing", "/#integrations"].includes(link.href) ? (
                          <button
                            onClick={() => {
                              const sectionId = link.href.replace("/#", "");
                              const section = document.getElementById(sectionId);
                              if (section) {
                                section.scrollIntoView({ behavior: "smooth" });
                              }
                            }}
                            onMouseEnter={() => setHoveredItem(itemId)}
                            onMouseLeave={() => setHoveredItem(null)}
                            className="text-white/70 hover:text-white transition-all hover:translate-x-1 inline-block"
                          >
                            {splitIntoSpans(link.name, itemId)}
                          </button>
                        ) : link.name === "Contact" ? (
                          <button
                            onClick={() =>
                            (window.location.href =
                              "https://app-geneilytics.assimilate.co.in/contact-us")
                            }
                            onMouseEnter={() => setHoveredItem(itemId)}
                            onMouseLeave={() => setHoveredItem(null)}
                            className="text-white/70 hover:text-white transition-all hover:translate-x-1 inline-block"
                          >
                            {splitIntoSpans(link.name, itemId)}
                          </button>
                        ) : (
                          <a
                            href={link.href}
                            onMouseEnter={() => setHoveredItem(itemId)}
                            onMouseLeave={() => setHoveredItem(null)}
                            className="text-white/70 hover:text-white transition-all hover:translate-x-1 inline-block"
                          >
                            {splitIntoSpans(link.name, itemId)}
                          </a>
                        )
                      }

                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <div>
            <h4 className="font-bold text-lg mb-4">Contact Us</h4>
            <ul className="space-y-3 text-white/70">
              <li className="flex items-start gap-2">
                <MapPin className="w-10 h-10 mt-1 text-white/80" />
                <span
                  onClick={() =>
                    window.open(
                      "https://www.google.com/maps/place/Assimilate+Technologies+Pvt+Ltd/@18.5638699,73.7783011,17z/data=!…",
                      "_blank"
                    )
                  }
                  className="cursor-pointer hover:text-white transition-all"
                  onMouseEnter={() => setHoveredItem('address')}
                  onMouseLeave={() => setHoveredItem(null)}
                >
                  {splitIntoSpans("2nd Floor,Signet Corner S.no. 134+6,Baner Pune – 411045", 'address')}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-5 h-5 text-white/80" />
                <a
                  href="https://wa.me/918888899151"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-all"
                  onMouseEnter={() => setHoveredItem('phone')}
                  onMouseLeave={() => setHoveredItem(null)}
                >
                  {splitIntoSpans("+91 8888899151", 'phone')}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-white/80" />
                <span
                  onClick={() =>
                    window.open("https://mail.google.com/mail/?view=cm&fs=1&to=info@geneilytics.ai", "_blank")
                  }
                  className="hover:text-white transition-all cursor-pointer"
                  onMouseEnter={() => setHoveredItem('email')}
                  onMouseLeave={() => setHoveredItem(null)}
                >
                  {splitIntoSpans("info@geneilytics.ai", 'email')}
                </span>
              </li>
            </ul>
          </div>

        </div>

        <div className="border-t border-white/10 pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
            <p className="text-white/60 text-sm">
              © {new Date().getFullYear()} Geneilytics. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;