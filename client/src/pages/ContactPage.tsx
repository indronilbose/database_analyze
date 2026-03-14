import React, { useState, useRef, useEffect } from "react";
import logoImg from "../../public/cxo_nexus_logo.png";
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import { axiosInstance } from "@/contexts/AuthContext";
import { toast } from "sonner";
import axios from "axios";
import { Link } from "react-router-dom";

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  countryCode: string;
  phone: string;
  company: string;
  subject: string;
  message: string;
}

interface ValidationErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  subject?: string;
  message?: string;
}

interface CountryCode {
  code: string;
  dialCode: string;
  name: string;
}

const ContactPage: React.FC = () => {
  const [formData, setFormData] = useState<FormData>({
    firstName: "",
    lastName: "",
    email: "",
    countryCode: "+91",
    phone: "",
    company: "",
    subject: "",
    message: "",
  });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  const countryCodes: CountryCode[] = [
    { code: "IN", dialCode: "+91", name: "India" },
    { code: "US", dialCode: "+1", name: "United States" },
    { code: "GB", dialCode: "+44", name: "United Kingdom" },
    { code: "CA", dialCode: "+1", name: "Canada" },
    { code: "AU", dialCode: "+61", name: "Australia" },
    { code: "DE", dialCode: "+49", name: "Germany" },
    { code: "FR", dialCode: "+33", name: "France" },
    { code: "JP", dialCode: "+81", name: "Japan" },
    { code: "SG", dialCode: "+65", name: "Singapore" },
    { code: "AE", dialCode: "+971", name: "UAE" },
    { code: "HK", dialCode: "+852", name: "Hong Kong" },
    { code: "HU", dialCode: "+36", name: "Hungary" },
    { code: "IS", dialCode: "+354", name: "Iceland" },
    { code: "HN", dialCode: "+504", name: "Honduras" },
    { code: "CN", dialCode: "+86", name: "China" },
    { code: "BR", dialCode: "+55", name: "Brazil" },
    { code: "RU", dialCode: "+7", name: "Russia" },
    { code: "ZA", dialCode: "+27", name: "South Africa" },
    { code: "KR", dialCode: "+82", name: "South Korea" },
    { code: "IT", dialCode: "+39", name: "Italy" },
    { code: "ES", dialCode: "+34", name: "Spain" },
    { code: "NL", dialCode: "+31", name: "Netherlands" },
    { code: "SE", dialCode: "+46", name: "Sweden" },
    { code: "NO", dialCode: "+47", name: "Norway" },
    { code: "DK", dialCode: "+45", name: "Denmark" },
    { code: "FI", dialCode: "+358", name: "Finland" },
    { code: "PL", dialCode: "+48", name: "Poland" },
    { code: "TR", dialCode: "+90", name: "Turkey" },
    { code: "MX", dialCode: "+52", name: "Mexico" },
    { code: "AR", dialCode: "+54", name: "Argentina" },
  ];

  const subjects = [
    "General Inquiry",
    "Sales & Pricing",
    "Technical Support",
    "Partnership",
    "Press & Media",
    "Careers",
  ];

  const filteredCountries = countryCodes.filter(
    (country) =>
      country.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      country.dialCode.includes(searchTerm) ||
      country.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getCurrentCountry = () => {
    return (
      countryCodes.find(
        (country) => country.dialCode === formData.countryCode
      ) || countryCodes[0]
    );
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsCountryDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const validateForm = (): boolean => {
    const newErrors: ValidationErrors = {};

    if (!formData.firstName) newErrors.firstName = "First name is required";
    if (!formData.lastName) newErrors.lastName = "Last name is required";

    if (!formData.email) newErrors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email))
      newErrors.email = "Enter a valid email address";

    if (formData.phone) {
      const phoneRegexByCountry: Record<string, RegExp> = {
        "+91": /^[6-9]\d{9}$/,
        "+1": /^[2-9]\d{9}$/,
        "+44": /^7\d{9}$/,
        "+61": /^4\d{8}$/,
        "+49": /^\d{10,11}$/,
        "+33": /^\d{9}$/,
        "+81": /^\d{9,10}$/,
        "+971": /^\d{8,9}$/,
        "+65": /^\d{8}$/,
        "+86": /^\d{11}$/,
      };

      const countryRegex = phoneRegexByCountry[formData.countryCode];
      if (countryRegex && !countryRegex.test(formData.phone)) {
        newErrors.phone = "Invalid phone number format for selected country";
      } else if (!countryRegex && !/^[0-9]{7,15}$/.test(formData.phone)) {
        newErrors.phone = "Phone must be 7–15 digits";
      }
    }

    if (!formData.subject) newErrors.subject = "Subject is required";

    if (!formData.message.trim() || formData.message.length < 10)
      newErrors.message = "Message must be at least 10 characters";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (errors[name as keyof ValidationErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleCountrySelect = (country: CountryCode) => {
    setFormData({ ...formData, countryCode: country.dialCode });
    setIsCountryDropdownOpen(false);
    setSearchTerm("");
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "");
    setFormData({ ...formData, phone: value });
    if (errors.phone) {
      setErrors((prev) => ({ ...prev, phone: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) {
      toast.error("Please correct the errors in the form");
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        phone: formData.phone ? `${formData.countryCode}${formData.phone}` : "",
      };
      await axios.post(
        `${import.meta.env.VITE_API_AUTH_URL}/contact/send-email`,
        payload
      );
      toast.success("Message sent successfully!");
      setIsSubmitted(true);
      setTimeout(() => {
        setFormData({
          firstName: "",
          lastName: "",
          email: "",
          countryCode: "+91",
          phone: "",
          company: "",
          subject: "",
          message: "",
        });
        setIsSubmitted(false);
      }, 2500);
    } catch (err) {
      console.error("Submit error:", err);
      toast.error("Failed to send message. Try again later.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const scrollToContactForm = () => {
    const contactFormSection = document.getElementById("contact-form-section");
    if (contactFormSection) {
      contactFormSection.scrollIntoView({ behavior: "smooth", block: "start" });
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
        <div className="max-w-7xl mx-auto flex justify-between items-center py-3 px-4 sm:px-6">
          <div className="flex items-center">
            <img src={logoImg} alt="CXO Nexus" className="h-8 sm:h-10 w-auto" />
          </div>
          <Link
            to="https://geneilytics.assimilate.co.in"
            className="flex items-center text-sm font-medium transition-colors hover:opacity-80"
            style={{ color: "#20D8D8" }}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Link>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-8 sm:py-12 md:py-16">
        {/* Hero Section */}
        <div className="text-center mb-8 sm:mb-12 md:mb-16">
          <h1
            className="text-2xl sm:text-3xl md:text-4xl lg:text-6xl font-bold mb-4 sm:mb-6"
            style={{ color: "#20D8D8" }}
          >
            Get in Touch
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-gray-300 max-w-2xl mx-auto px-4">
            Ready to transform your spend intelligence? Let's start a
            conversation
          </p>
        </div>

        <div
          className="grid lg:grid-cols-2 gap-6 sm:gap-8 md:gap-12"
          id="contact-form-section"
        >
          {/* Contact Form */}
          <div
            className="rounded-xl p-4 sm:p-6 md:p-8 backdrop-blur-sm border order-2 lg:order-1"
            style={{
              backgroundColor: "rgba(11, 19, 43, 0.6)",
              borderColor: "rgba(32, 216, 216, 0.2)",
            }}
          >
            <h2
              className="text-xl sm:text-2xl md:text-3xl font-bold mb-4 sm:mb-6"
              style={{ color: "#20D8D8" }}
            >
              Send Us a Message
            </h2>
            <p className="text-gray-300 mb-6 sm:mb-8 text-sm sm:text-base">
              Fill out the form and our team will get back to you within 24
              hours
            </p>

            {isSubmitted ? (
              <div className="text-center py-8 sm:py-12">
                <div
                  className="inline-flex p-3 sm:p-4 rounded-full mb-4 sm:mb-6"
                  style={{ backgroundColor: "rgba(32, 216, 216, 0.2)" }}
                >
                  <CheckCircle
                    className="h-8 w-8 sm:h-12 sm:w-12"
                    style={{ color: "#20D8D8" }}
                  />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-white mb-2 sm:mb-3">
                  Message Sent!
                </h3>
                <p className="text-gray-300 text-sm sm:text-base">
                  Thank you for contacting CXO Nexus. We'll respond shortly.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  {["firstName", "lastName"].map((field) => (
                    <div key={field}>
                      <label className="block text-gray-300 mb-1 sm:mb-2 text-xs sm:text-sm font-medium">
                        {field === "firstName" ? "First Name" : "Last Name"} *
                      </label>
                      <input
                        name={field}
                        value={formData[field as keyof FormData]}
                        onChange={handleChange}
                        className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-white placeholder-gray-500 focus:outline-none transition-all text-sm sm:text-base ${
                          errors[field as keyof ValidationErrors]
                            ? "bg-red-950/30 border-red-500"
                            : "bg-gray-900/50 border-gray-700 focus:border-cyan-500"
                        } border`}
                        placeholder={
                          field === "firstName" ? "First Name" : "Last Name"
                        }
                        style={{
                          borderColor: errors[field as keyof ValidationErrors]
                            ? "#ef4444"
                            : "rgba(32, 216, 216, 0.3)",
                        }}
                      />
                      {errors[field as keyof ValidationErrors] && (
                        <p className="text-red-400 text-xs sm:text-sm flex items-center mt-1 sm:mt-2">
                          <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                          {errors[field as keyof ValidationErrors]}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-gray-300 mb-1 sm:mb-2 text-xs sm:text-sm font-medium">
                    Work Email *
                  </label>
                  <input
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="you@company.com"
                    className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-white placeholder-gray-500 focus:outline-none transition-all text-sm sm:text-base ${
                      errors.email
                        ? "bg-red-950/30 border-red-500"
                        : "bg-gray-900/50 border-gray-700 focus:border-cyan-500"
                    } border`}
                    style={{
                      borderColor: errors.email
                        ? "#ef4444"
                        : "rgba(32, 216, 216, 0.3)",
                    }}
                  />
                  {errors.email && (
                    <p className="text-red-400 text-xs sm:text-sm flex items-center mt-1 sm:mt-2">
                      <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-gray-300 mb-1 sm:mb-2 text-xs sm:text-sm font-medium">
                    Phone Number
                  </label>
                  <div className="flex" ref={dropdownRef}>
                    <div className="relative flex-1">
                      <div
                        className={`flex rounded-lg overflow-hidden border ${
                          errors.phone ? "border-red-500" : "border-gray-700"
                        } focus-within:border-cyan-500 transition-all`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setIsCountryDropdownOpen(!isCountryDropdownOpen)
                          }
                          className="flex items-center px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-900/70 hover:bg-gray-900/90 transition-colors border-r border-gray-700 min-w-[100px] sm:min-w-[120px]"
                        >
                          <img
                            src={`https://flagcdn.com/w20/${getCurrentCountry().code.toLowerCase()}.png`}
                            alt={getCurrentCountry().name}
                            className="w-4 h-3 sm:w-5 sm:h-3.5 mr-2 rounded-sm"
                            onError={(e) =>
                              ((e.target as HTMLImageElement).style.display =
                                "none")
                            }
                          />
                          <span className="text-white text-xs sm:text-sm font-medium">
                            {getCurrentCountry().dialCode}
                          </span>
                          <ChevronDown className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400 ml-1 sm:ml-2" />
                        </button>
                        <input
                          name="phone"
                          type="tel"
                          value={formData.phone}
                          onChange={handlePhoneChange}
                          placeholder="Phone Number"
                          className="flex-1 px-3 sm:px-4 py-2.5 sm:py-3 bg-transparent text-white placeholder-gray-500 focus:outline-none text-sm sm:text-base"
                        />
                      </div>

                      {isCountryDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-gray-900/95 backdrop-blur-sm border border-cyan-500/30 rounded-lg shadow-2xl z-50 max-h-56 sm:max-h-64 overflow-y-auto">
                          {filteredCountries.map((country) => (
                            <button
                              key={country.code}
                              type="button"
                              onClick={() => handleCountrySelect(country)}
                              className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 text-left flex items-center hover:bg-cyan-500/10 transition-all text-sm sm:text-base ${
                                formData.countryCode === country.dialCode
                                  ? "bg-cyan-500/20 text-cyan-400"
                                  : "text-gray-300"
                              }`}
                            >
                              <img
                                src={`https://flagcdn.com/w20/${country.code.toLowerCase()}.png`}
                                alt={country.name}
                                className="w-4 h-3 sm:w-5 sm:h-3.5 mr-2 sm:mr-3 rounded-sm"
                                onError={(e) =>
                                  ((
                                    e.target as HTMLImageElement
                                  ).style.display = "none")
                                }
                              />
                              <span className="font-medium">
                                {country.dialCode}
                              </span>
                              <span className="ml-2 sm:ml-3 text-xs sm:text-sm text-gray-500">
                                {country.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  {errors.phone && (
                    <p className="text-red-400 text-xs sm:text-sm flex items-center mt-1 sm:mt-2">
                      <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                      {errors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-gray-300 mb-1 sm:mb-2 text-xs sm:text-sm font-medium">
                    Company
                  </label>
                  <input
                    name="company"
                    value={formData.company}
                    onChange={handleChange}
                    placeholder="Your Company"
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-900/50 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-all text-sm sm:text-base"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 mb-1 sm:mb-2 text-xs sm:text-sm font-medium">
                    I'm interested in *
                  </label>
                  <select
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-900/50 border rounded-lg text-white focus:outline-none transition-all text-sm sm:text-base ${
                      errors.subject
                        ? "border-red-500"
                        : "border-gray-700 focus:border-cyan-500"
                    }`}
                  >
                    <option value="">Select a subject</option>
                    {subjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {errors.subject && (
                    <p className="text-red-400 text-xs sm:text-sm flex items-center mt-1 sm:mt-2">
                      <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                      {errors.subject}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-gray-300 mb-1 sm:mb-2 text-xs sm:text-sm font-medium">
                    Message *
                  </label>
                  <textarea
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Tell us about your needs..."
                    rows={4}
                    className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-900/50 border rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition-all resize-none text-sm sm:text-base ${
                      errors.message ? "border-red-500" : "border-gray-700"
                    }`}
                  />
                  {errors.message && (
                    <p className="text-red-400 text-xs sm:text-sm flex items-center mt-1 sm:mt-2">
                      <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                      {errors.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 sm:py-4 rounded-full font-semibold text-base sm:text-lg transition-all flex items-center justify-center space-x-2 sm:space-x-3 disabled:opacity-60"
                  style={{ backgroundColor: "#20D8D8", color: "#0B132B" }}
                >
                  {isSubmitting ? (
                    <>Sending...</>
                  ) : (
                    <>
                      <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                      <span>Send Message</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Contact Info Sidebar */}
          <div className="space-y-6 sm:space-y-8 order-1 lg:order-2">
            <div
              className="rounded-xl p-4 sm:p-6 md:p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h3
                className="text-xl sm:text-2xl font-bold mb-6 sm:mb-8"
                style={{ color: "#20D8D8" }}
              >
                Contact Information
              </h3>
              <div className="space-y-4 sm:space-y-6">
                <div className="flex items-start space-x-3 sm:space-x-4">
                  <div
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: "rgba(32, 216, 216, 0.2)" }}
                  >
                    <Mail
                      className="w-4 h-4 sm:w-6 sm:h-6"
                      style={{ color: "#20D8D8" }}
                    />
                  </div>
                  <div>
                    <div className="font-semibold text-white mb-1 text-sm sm:text-base">
                      Email
                    </div>

                    <button
                      onClick={() =>
                        window.open(
                          "https://mail.google.com/mail/?view=cm&fs=1&to=info@cxonexus.com",
                          "_blank"
                        )
                      }
                      className="text-gray-300 hover:text-cyan-400 transition-colors text-xs sm:text-sm"
                    >
                      info@cxonexus.com
                    </button>
                  </div>
                </div>

                <div className="flex items-start space-x-3 sm:space-x-4">
                  <div
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: "rgba(32, 216, 216, 0.2)" }}
                  >
                    <Phone
                      className="w-4 h-4 sm:w-6 sm:h-6"
                      style={{ color: "#20D8D8" }}
                    />
                  </div>
                  <div>
                    <div className="font-semibold text-white mb-1 text-sm sm:text-base">
                      Phone
                    </div>
                    <a
                      href="https://wa.me/918888899151"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-gray-300 hover:text-cyan-400 transition-colors text-xs sm:text-sm"
                    >
                      +91 8888899151
                    </a>
                  </div>
                </div>

                {/* <div className="flex items-start space-x-3 sm:space-x-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'rgba(32, 216, 216, 0.2)' }}>
                    <Clock className="w-4 h-4 sm:w-6 sm:h-6" style={{ color: '#20D8D8' }} />
                  </div>
                  <div>
                    <div className="font-semibold text-white mb-1 text-sm sm:text-base">Hours</div>
                    <p className="text-gray-300 text-xs sm:text-sm">Monday – Friday: 9:00 AM – 6:00 PM IST</p>
                  </div>
                </div> */}

                {/* <div className="flex items-start space-x-3 sm:space-x-4 cursor-pointer" onClick={() => window.open("https://www.google.com/maps/place/Assimilate+Technologies+Pvt+Ltd/@18.5638699,73.7783011,17z", "_blank")}>
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'rgba(32, 216, 216, 0.2)' }}>
                    <MapPin className="w-4 h-4 sm:w-6 sm:h-6" style={{ color: '#20D8D8' }} />
                  </div>
                  <div>
                    <div className="font-semibold text-white mb-1 text-sm sm:text-base">Location</div>
                    <p className="text-gray-300 text-xs sm:text-sm">
                      2nd Floor, Signet Corner<br />
                      S.no. 134+6, Baner<br />
                      Pune – 411045, India
                    </p>
                  </div>
                </div> */}
              </div>
            </div>

            <div
              className="rounded-xl p-4 sm:p-6 md:p-8 backdrop-blur-sm border"
              style={{
                backgroundColor: "rgba(11, 19, 43, 0.6)",
                borderColor: "rgba(32, 216, 216, 0.2)",
              }}
            >
              <h3
                className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6"
                style={{ color: "#20D8D8" }}
              >
                Frequently Asked Questions
              </h3>
              <div className="space-y-4 sm:space-y-6 text-gray-300">
                <div>
                  <h4 className="font-semibold text-white mb-1 sm:mb-2 text-sm sm:text-base">
                    How quickly will you respond?
                  </h4>
                  <p className="text-xs sm:text-sm">
                    We typically respond within 24 hours during business days.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-white mb-1 sm:mb-2 text-sm sm:text-base">
                    Do you offer demos?
                  </h4>
                  <p className="text-xs sm:text-sm">
                    Yes! We offer personalized demos tailored to your business
                    needs.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-white mb-1 sm:mb-2 text-sm sm:text-base">
                    What's your support availability?
                  </h4>
                  <p className="text-xs sm:text-sm">
                    24/7 for urgent issues, regular support during business
                    hours.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ContactPage;
