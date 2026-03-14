import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ChevronUp } from "lucide-react";

const TermsOfService: React.FC = () => {
  const [activeSection, setActiveSection] = useState("");

  // Table of contents sections
  const sections = [
    { id: "acceptance", title: "Acceptance of Terms" },
    { id: "description", title: "Description of Service" },
    { id: "user-accounts", title: "User Accounts and Registration" },
    { id: "acceptable-use", title: "Acceptable Use Policy" },
    { id: "intellectual-property", title: "Intellectual Property Rights" },
    { id: "privacy", title: "Privacy and Data Protection" },
    { id: "payment", title: "Payment Terms" },
    { id: "termination", title: "Termination and Suspension" },
    { id: "disclaimers", title: "Disclaimers and Limitations" },
    { id: "indemnification", title: "Indemnification" },
    { id: "governing-law", title: "Governing Law and Disputes" },
    { id: "changes", title: "Changes to Terms" },
    { id: "contact", title: "Contact Information" },
  ];

  // Scroll spy functionality
  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 100;

      for (const section of sections) {
        const element = document.getElementById(section.id);
        if (element) {
          const offsetTop = element.offsetTop;
          const offsetBottom = offsetTop + element.offsetHeight;

          if (scrollPosition >= offsetTop && scrollPosition < offsetBottom) {
            setActiveSection(section.id);
            break;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll(); // Initial check

    return () => window.removeEventListener("scroll", handleScroll);
  }, [sections]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#0B132B" }}>
      {/* Header */}
      <header
        className="border-b sticky top-0 z-40 backdrop-blur-md"
        style={{
          backgroundColor: "rgba(11, 19, 43, 0.95)",
          borderColor: "rgba(32, 216, 216, 0.2)",
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between">
            <Link to="https://geneilytics.assimilate.co.in" className="flex items-center">
              <img
                src="/cxo_nexus_logo.png"
                alt="CXO Nexus"
                className="h-10 w-auto"
              />
            </Link>
            <Link
              to="https://geneilytics.assimilate.co.in"
              className="flex items-center text-sm font-medium transition-colors hover:opacity-80"
              style={{ color: "#20D8D8" }}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Page Title */}
        <div className="text-center mb-16">
          <h1
            className="text-4xl md:text-5xl font-bold mb-4"
            style={{ color: "#20D8D8" }}
          >
            Terms of Service
          </h1>
          <p className="text-lg text-gray-300 max-w-3xl mx-auto">
            These terms govern your use of Geneilytics AI-powered dashboard and
            services.
          </p>
        </div>

        <div className="grid lg:grid-cols-4 gap-8">
          {/* Table of Contents */}
          <div className="lg:col-span-1">
            <div
              className="sticky top-24 rounded-xl p-6 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h3 className="font-semibold mb-4" style={{ color: "#20D8D8" }}>
                Table of Contents
              </h3>
              <nav className="space-y-2">
                {sections.map((section) => (
                  <button
                    key={section.id}
                    onClick={() => scrollToSection(section.id)}
                    className={`block text-left text-sm transition-all w-full text-left px-3 py-2 rounded-lg ${activeSection === section.id
                        ? "font-medium"
                        : "hover:opacity-80"
                      }`}
                    style={{
                      color:
                        activeSection === section.id ? "#20D8D8" : "#9CA3AF",
                      backgroundColor:
                        activeSection === section.id
                          ? "rgba(32, 216, 216, 0.1)"
                          : "transparent",
                    }}
                  >
                    {section.title}
                  </button>
                ))}
              </nav>
            </div>
          </div>

          {/* Content */}
          <div className="lg:col-span-3 space-y-8">
            <section
              id="acceptance"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                1. Acceptance of Terms
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  By accessing or using Geneilytics ("Service"), you agree to be
                  bound by these Terms of Service ("Terms"). If you disagree
                  with any part of these terms, then you may not access the
                  Service.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  These Terms apply to all visitors, users, and others who
                  access or use the Service. By using our Service, you represent
                  that you are at least 18 years old and have the legal capacity
                  to enter into these Terms.
                </p>
              </div>
            </section>

            <section
              id="description"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                2. Description of Service
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  Geneilytics is an AI-powered dashboard that analyzes your
                  database and answers your queries. Our Service includes:
                </p>
                <ul className="space-y-2 text-gray-300">
                  {[
                    "AI-driven database analysis and querying",
                    "Natural language processing for query handling",
                    "Data visualization and reporting",
                    "Integration with various databases",
                    "Secure data handling and compliance features",
                    "Automated insights and recommendations",
                  ].map((item, index) => (
                    <li key={index} className="flex items-start">
                      <span
                        className="mr-3 mt-1.5 flex-shrink-0"
                        style={{ color: "#20D8D8" }}
                      >
                        •
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section
              id="user-accounts"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                3. User Accounts and Registration
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  To access certain features of the Service, you must register
                  for an account. You agree to:
                </p>
                <ul className="space-y-2 text-gray-300">
                  {[
                    "Provide accurate, current, and complete information during registration",
                    "Maintain and promptly update your account information",
                    "Maintain the security of your account credentials",
                    "Accept responsibility for all activities under your account",
                    "Notify us immediately of any unauthorized use of your account",
                  ].map((item, index) => (
                    <li key={index} className="flex items-start">
                      <span
                        className="mr-3 mt-1.5 flex-shrink-0"
                        style={{ color: "#20D8D8" }}
                      >
                        •
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-gray-300 leading-relaxed">
                  You are responsible for safeguarding the password and for all
                  activities that occur under your account. We cannot and will
                  not be liable for any loss or damage from your failure to
                  comply with this security obligation.
                </p>
              </div>
            </section>

            <section
              id="acceptable-use"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                4. Acceptable Use Policy
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  You agree not to use the Service to:
                </p>
                <ul className="space-y-2 text-gray-300">
                  {[
                    "Violate any applicable laws, regulations, or industry standards",
                    "Query or process data without proper authorization",
                    "Engage in harassment, abuse, or threatening behavior",
                    "Transmit malware or other harmful content",
                    "Attempt to gain unauthorized access to our systems",
                    "Reverse engineer, decompile, or disassemble the Service",
                    "Use the Service for any illegal or unauthorized purpose",
                  ].map((item, index) => (
                    <li key={index} className="flex items-start">
                      <span
                        className="mr-3 mt-1.5 flex-shrink-0"
                        style={{ color: "#20D8D8" }}
                      >
                        •
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-gray-300 leading-relaxed">
                  You must comply with all applicable data protection laws,
                  including but not limited to GDPR, CCPA, and other privacy
                  regulations.
                </p>
              </div>
            </section>

            <section
              id="intellectual-property"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                5. Intellectual Property Rights
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  The Service and its original content, features, and
                  functionality are and will remain the exclusive property of
                  Geneilytics and its licensors. The Service is protected by
                  copyright, trademark, and other laws of both the United States
                  and foreign countries.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  Our trademarks and trade dress may not be used in connection
                  with any product or service without our prior written consent.
                  You retain ownership of any content you submit to the Service,
                  but grant us a license to use, modify, and display such
                  content in connection with providing the Service.
                </p>
              </div>
            </section>

            <section
              id="privacy"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                6. Privacy and Data Protection
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  Your privacy is important to us. Our collection and use of
                  personal information is governed by our Privacy Policy, which
                  is incorporated into these Terms by reference.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  You are responsible for ensuring that your use of the Service
                  complies with applicable data protection laws, including GDPR,
                  CCPA, and other privacy regulations. You must obtain proper
                  consent from individuals before collecting or processing their
                  personal data through our Service.
                </p>
              </div>
            </section>

            <section
              id="payment"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                7. Payment Terms
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  Subscription fees are billed in advance on a monthly or annual
                  basis. You agree to pay all fees associated with your
                  subscription plan.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  All fees are non-refundable except as expressly stated in
                  these Terms. We reserve the right to change our pricing with
                  30 days' notice. Price changes will not affect your current
                  billing cycle.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  Failure to pay may result in suspension or termination of your
                  account. You are responsible for all taxes associated with
                  your use of the Service.
                </p>
              </div>
            </section>

            <section
              id="termination"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                8. Termination and Suspension
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  You may terminate your account at any time by contacting our
                  support team. We may terminate or suspend your account
                  immediately, without prior notice, for conduct that we believe
                  violates these Terms or is harmful to other users or the
                  Service.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  Upon termination, your right to use the Service will cease
                  immediately. We may delete your account and data, though we
                  may retain certain information as required by law or for
                  legitimate business purposes.
                </p>
              </div>
            </section>

            <section
              id="disclaimers"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                9. Disclaimers and Limitations
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT
                  WARRANTIES OF ANY KIND. WE DISCLAIM ALL WARRANTIES, EXPRESS OR
                  IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF
                  MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND
                  NON-INFRINGEMENT.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  IN NO EVENT SHALL GENEILYTICS BE LIABLE FOR ANY INDIRECT,
                  INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES,
                  INCLUDING WITHOUT LIMITATION, LOSS OF PROFITS, DATA, USE,
                  GOODWILL, OR OTHER INTANGIBLE LOSSES.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  OUR TOTAL LIABILITY TO YOU FOR ANY CLAIMS ARISING FROM THESE
                  TERMS OR YOUR USE OF THE SERVICE SHALL NOT EXCEED THE AMOUNT
                  PAID BY YOU TO US IN THE TWELVE MONTHS PRECEDING THE CLAIM.
                </p>
              </div>
            </section>

            <section
              id="indemnification"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                10. Indemnification
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  You agree to defend, indemnify, and hold harmless Geneilytics
                  and its officers, directors, employees, and agents from and
                  against any claims, damages, obligations, losses, liabilities,
                  costs, or debt, and expenses arising from:
                </p>
                <ul className="space-y-2 text-gray-300">
                  {[
                    "Your use of the Service",
                    "Your violation of these Terms",
                    "Your violation of any third-party right",
                    "Any content you submit to the Service",
                  ].map((item, index) => (
                    <li key={index} className="flex items-start">
                      <span
                        className="mr-3 mt-1.5 flex-shrink-0"
                        style={{ color: "#20D8D8" }}
                      >
                        •
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section
              id="governing-law"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                11. Governing Law and Disputes
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  These Terms shall be governed by and construed in accordance
                  with the laws of the State of Delaware, without regard to its
                  conflict of law provisions.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  Any disputes arising from these Terms or your use of the
                  Service shall be resolved through binding arbitration in
                  accordance with the rules of the American Arbitration
                  Association. The arbitration shall be conducted in Delaware.
                </p>
              </div>
            </section>

            <section
              id="changes"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                12. Changes to Terms
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  We reserve the right to modify these Terms at any time. We
                  will notify users of any material changes by posting the new
                  Terms on this page and updating the "Last updated" date.
                </p>
                <p className="text-gray-300 leading-relaxed">
                  Your continued use of the Service after any changes
                  constitutes acceptance of the new Terms. If you do not agree
                  to the new Terms, you must stop using the Service.
                </p>
              </div>
            </section>

            <section
              id="contact"
              className="rounded-xl p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h2
                className="text-2xl font-bold mb-4"
                style={{ color: "#20D8D8" }}
              >
                13.
              </h2>
              <div className="space-y-4">
                <p className="text-gray-300 leading-relaxed">
                  If you have any questions about these Terms of Service, please
                  contact us at:
                </p>
                <div
                  className="rounded-lg p-6 border"
                  style={{
                    backgroundColor: "rgba(32, 216, 216, 0.05)",
                    borderColor: "rgba(32, 216, 216, 0.2)",
                  }}
                >
                  <p className="text-gray-300 leading-relaxed">
                    <strong style={{ color: "#20D8D8" }}>Geneilytics</strong>
                    <br />
                    Email:
                    <a
                      href="mailto:info@geneilytics.ai"
                      className="hover:opacity-80"
                      style={{ color: "#20D8D8" }}
                    >
                      info@geneilytics.ai
                    </a>
                    <br />
                    Phone:
                    <a
                      href="tel:+918888899151"
                      className="hover:opacity-80"
                      style={{ color: "#20D8D8" }}
                    >
                      +91 8888899151
                    </a>
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Scroll to Top Button */}
      <button
        onClick={scrollToTop}
        className="fixed bottom-8 right-8 p-3 rounded-full shadow-lg transition-all hover:opacity-90 z-50"
        style={{ backgroundColor: "#20D8D8" }}
        aria-label="Scroll to top"
      >
        <ChevronUp className="h-6 w-6" style={{ color: "#0B132B" }} />
      </button>
    </div>
  );
};

export default TermsOfService;
