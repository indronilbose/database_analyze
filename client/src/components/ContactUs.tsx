
import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Clock,
  MessageSquare,
  Send,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import logoImg from "../../public/cxo_nexus_logo.png";
import { axiosInstance } from "@/contexts/AuthContext";
import Footer from "./Footer";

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

const ContactUs: React.FC = () => {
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

  // Comprehensive country codes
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

  // Filter countries based on search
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

    // First Name & Last Name
    if (!formData.firstName) newErrors.firstName = "First name is required";
    if (!formData.lastName) newErrors.lastName = "Last name is required";

    // Email
    if (!formData.email) newErrors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email))
      newErrors.email = "Enter a valid email address";

    // Phone
    if (formData.phone) {
      const phoneRegexByCountry: Record<string, RegExp> = {
        "+91": /^[6-9]\d{9}$/, // India: 10 digits, starts 6-9
        "+1": /^[2-9]\d{9}$/, // US/Canada: 10 digits, starts 2-9
        "+44": /^7\d{9}$/, // UK: 10 digits, starts with 7
        "+61": /^4\d{8}$/, // Australia: 9 digits, starts with 4
        "+49": /^\d{10,11}$/, // Germany: 10–11 digits
        "+33": /^\d{9}$/, // France: 9 digits
        "+81": /^\d{9,10}$/, // Japan: 9–10 digits
        "+971": /^\d{8,9}$/, // UAE: 8–9 digits
        "+65": /^\d{8}$/, // Singapore: 8 digits
        "+86": /^\d{11}$/, // China: 11 digits
      };

      const countryRegex = phoneRegexByCountry[formData.countryCode];
      if (countryRegex && !countryRegex.test(formData.phone)) {
        newErrors.phone = "Invalid phone number format for selected country";
      } else if (!countryRegex && !/^[0-9]{7,15}$/.test(formData.phone)) {
        newErrors.phone = "Phone must be 7–15 digits";
      }
    }

    // Subject
    if (!formData.subject) newErrors.subject = "Subject is required";

    // Message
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
    const value = e.target.value.replace(/\D/g, ""); // Remove non-digits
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
      await axiosInstance.post(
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f9fbfc] to-white">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex justify-between items-center py-3 px-4 sm:px-6">
          <Link to="https://geneilytics.assimilate.co.in/" className="flex items-center">
            <img src={logoImg} alt="CXO Nexus" className="h-8 sm:h-10 w-auto" />
          </Link>
          <Link
            to="https://geneilytics.assimilate.co.in/"
            className="flex items-center text-sm font-medium text-gray-600 hover:text-gray-900 transition-all"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            <span className="hidden sm:inline">Back to Home</span>
          </Link>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-16">
        <div className="text-center mb-8 sm:mb-14">
          <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-[#00437A] to-[#FD8100] bg-clip-text text-transparent">
            Contact CXO Nexus
          </h1>
          <p className="text-gray-600 text-sm sm:text-lg max-w-2xl mx-auto">
            Have questions or want to learn more about our AI-powered insights?
            Our team is here to help you every step of the way.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 sm:gap-8 lg:gap-12">
          {/* Contact Form */}
          <div className="bg-white shadow-md border border-gray-100 rounded-xl sm:rounded-2xl p-4 sm:p-6 md:p-8 order-2 lg:order-1">
            <h2 className="text-xl sm:text-2xl font-semibold text-[#003459] mb-4 sm:mb-6">
              Send us a Message
            </h2>
            {isSubmitted ? (
              <div className="text-center py-6 sm:py-8">
                <div className="inline-flex p-3 rounded-full bg-green-100 mb-4">
                  <CheckCircle className="h-6 sm:h-8 w-6 sm:w-8 text-green-600" />
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">
                  Message Sent!
                </h3>
                <p className="text-gray-600 text-sm sm:text-base">
                  Thank you for contacting CXO Nexus. We'll respond shortly.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
                {/* Name */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  {["firstName", "lastName"].map((field) => (
                    <div key={field}>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {field === "firstName" ? "First Name" : "Last Name"}
                      </label>
                      <input
                        name={field}
                        value={formData[field as keyof FormData]}
                        onChange={handleChange}
                        className={`w-full px-3 sm:px-4 py-2 sm:py-3 border rounded-lg focus:ring-2 transition-all text-sm sm:text-base text-gray-700 ${errors[field as keyof ValidationErrors]
                          ? "border-red-500 focus:ring-red-500"
                          : "border-gray-300 focus:ring-[#00437A]"
                          }`}
                        placeholder={field === "firstName" ? "Firstname" : "Lastname"}
                      />
                      {errors[field as keyof ValidationErrors] && (
                        <p className="text-red-600 text-xs sm:text-sm flex items-center mt-1">
                          <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                          {errors[field as keyof ValidationErrors]}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Email / Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email Address
                    </label>
                    <input
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="you@company.com"
                      className={`w-full px-3 sm:px-4 py-2 sm:py-3 border rounded-lg focus:ring-2 transition-all text-sm sm:text-base text-gray-700 ${errors.email
                        ? "border-red-500 focus:ring-red-500"
                        : "border-gray-300 focus:ring-[#00437A]"
                        }`}
                    />
                    {errors.email && (
                      <p className="text-red-600 text-xs sm:text-sm flex items-center mt-1">
                        <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />{" "}
                        {errors.email}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Phone Number
                    </label>

                    <div className="flex w-full" ref={dropdownRef}>
                      <div className="relative w-full">
                        <div className="flex w-full border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-[#00437A] focus-within:border-transparent transition-all overflow-hidden items-center">
                          {/* Country Code Button */}
                          <button
                            type="button"
                            onClick={() =>
                              setIsCountryDropdownOpen(!isCountryDropdownOpen)
                            }
                            className="flex items-center px-2 sm:px-3 py-2 sm:py-3 border-r border-gray-300 bg-white hover:bg-gray-50 transition-colors min-w-[80px] sm:min-w-[100px]"
                          >
                            <img
                              src={`https://flagcdn.com/w20/${getCurrentCountry().code.toLowerCase()}.png`}
                              alt={getCurrentCountry().name}
                              className="w-4 h-3 sm:w-5 sm:h-3.5 mr-1 sm:mr-2 rounded-sm"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display =
                                  "none";
                              }}
                            />
                            <span className="text-gray-700 font-medium text-xs sm:text-sm ">
                              {getCurrentCountry().dialCode}
                            </span>
                            <ChevronDown className="h-3 w-3 sm:h-4 sm:w-4 text-gray-500 ml-1" />
                          </button>

                          {/* Phone Input */}
                          <input
                            name="phone"
                            type="tel"
                            value={formData.phone}
                            onChange={handlePhoneChange}
                            placeholder="Phone Number"
                            className={`flex-1 px-2 sm:px-3 py-2 sm:py-3 border-none focus:ring-0 bg-transparent text-sm sm:text-base text-gray-900 placeholder-gray-400 ${errors.phone ? "placeholder-red-300" : ""
                              }`}
                          />
                        </div>

                        {/* Country Dropdown */}
                        {isCountryDropdownOpen && (
                          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto">
                            {/* Country List */}
                            <div className="max-h-48 overflow-y-auto">
                              {filteredCountries.map((country) => (
                                <button
                                  key={country.code}
                                  type="button"
                                  onClick={() => handleCountrySelect(country)}
                                  className={`w-full px-3 py-2 text-left hover:bg-gray-50 flex items-center text-sm ${formData.countryCode === country.dialCode
                                    ? "bg-blue-50 text-[#00437A] border-l-2 border-[#00437A] "
                                    : ""
                                    }`}
                                >
                                  <img
                                    src={`https://flagcdn.com/w20/${country.code.toLowerCase()}.png`}
                                    alt={country.name}
                                    className="w-4 h-3 sm:w-5 sm:h-3.5 mr-2 rounded-sm"
                                    onError={(e) => {
                                      (
                                        e.target as HTMLImageElement
                                      ).style.display = "none";
                                    }}
                                  />
                                  <span className="font-medium text-xs sm:text-sm text-gray-700">
                                    {country.dialCode}
                                  </span>
                                  <span className="text-gray-600 text-xs sm:text-sm ml-2 flex-1 text-left">
                                    {country.name}
                                  </span>
                                </button>
                              ))}
                              {filteredCountries.length === 0 && (
                                <div className="px-3 py-2 text-center text-gray-500 text-sm">
                                  No countries found
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    {errors.phone && (
                      <p className="text-red-600 text-xs sm:text-sm flex items-center mt-1">
                        <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                        {errors.phone}
                      </p>
                    )}
                  </div>
                </div>

                {/* Company */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Company (Optional)
                  </label>
                  <input
                    name="company"
                    value={formData.company}
                    onChange={handleChange}
                    placeholder="Your company name"
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#00437A] text-sm sm:text-base text-gray-700 "
                  />
                </div>

                {/* Subject */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subject
                  </label>
                  <select
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    className={`w-full px-3 sm:px-4 py-2 sm:py-3 border rounded-lg focus:ring-2 transition-all text-gray-700 text-sm sm:text-base ${errors.subject
                      ? "border-red-500 focus:ring-red-500"
                      : "border-gray-300 focus:ring-[#00437A]"
                      }`}
                  >
                    <option value="">Select a subject</option>
                    {subjects.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  {errors.subject && (
                    <p className="text-red-600 text-xs sm:text-sm flex items-center mt-1">
                      <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                      {errors.subject}
                    </p>
                  )}
                </div>

                {/* Message */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Message
                  </label>
                  <textarea
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Tell us how we can help..."
                    rows={4}
                    className={`w-full px-3 sm:px-4 py-2 sm:py-3 border rounded-lg focus:ring-2 transition-all text-sm sm:text-base text-gray-900 placeholder-gray-400 bg-transparent ${errors.message
                      ? "border-red-500 focus:ring-red-500"
                      : "border-gray-300 focus:ring-[#00437A]"
                      }`}
                  />
                  {errors.message && (
                    <p className="text-red-600 text-xs sm:text-sm flex items-center mt-1">
                      <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                      {errors.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-gradient-to-r from-[#00437A] to-[#7b61ff] text-white py-3 px-6 rounded-lg font-semibold shadow hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5 flex justify-center items-center disabled:opacity-50 text-sm sm:text-base"
                >
                  {isSubmitting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 sm:h-5 sm:w-5 border-b-2 border-white mr-2"></div>
                      Sending...
                    </>
                  ) : (
                    <>
                      Send Message
                      <Send className="ml-2 h-4 w-4 sm:h-5 sm:w-5" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Contact Info */}
          <div className="space-y-4 sm:space-y-6 lg:space-y-8 order-1 lg:order-2">
            <div className="bg-gradient-to-br from-[#00437A] to-[#7b61ff] rounded-xl sm:rounded-2xl p-4 sm:p-6 md:p-8 text-white shadow-lg">
              <h3 className="text-lg sm:text-xl font-semibold mb-4 sm:mb-6">
                Quick Contact
              </h3>
              <div className="space-y-3 sm:space-y-4 text-white/90">
                <div className="flex items-center text-sm sm:text-base">
                  <Mail className="h-4 w-4 sm:h-5 sm:w-5 mr-2 sm:mr-3" />
                  <span
                    onClick={() =>
                      window.open(
                        "https://mail.google.com/mail/?view=cm&fs=1&to=info@assimilatetechnologies.com",
                        "_blank"
                      )
                    }
                    className="cursor-pointer hover:text-white transition-all"
                  >
                    info@assimilatetechnologies.com
                  </span>
                </div>
                <div className="flex items-center text-sm sm:text-base">
                  <Phone className="h-4 w-4 sm:h-5 sm:w-5 mr-2 sm:mr-3" />
                  <a
                    href="https://wa.me/918888899151"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-all"
                  >
                    +91 8888899151
                  </a>
                </div>
              </div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl sm:rounded-2xl p-4 sm:p-6 md:p-8">
              <h3 className="text-base sm:text-lg font-semibold text-[#003459] mb-4 sm:mb-6">
                Office Hours & Location
              </h3>

              <div className="space-y-4 text-gray-600 text-sm sm:text-base">
                {/* Office Hours */}
                <div className="flex">
                  <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-[#00437A] mr-3 flex-shrink-0 mt-1" />
                  <div className="flex flex-col">
                    <p className="font-medium text-gray-800">Hours</p>
                    <p>Monday – Friday: 9:00 AM – 6:00 PM IST</p>
                  </div>
                </div>

                {/* Office Location */}
                <div
                  className="flex cursor-pointer hover:text-[#00437A] transition-all"
                  onClick={() =>
                    window.open(
                      "https://www.google.com/maps/place/Assimilate+Technologies+Pvt+Ltd/@18.5638699,73.7783011,17z",
                      "_blank"
                    )
                  }
                >
                  <MapPin className="w-5 h-5 sm:w-6 sm:h-6 text-[#00437A] mr-3 flex-shrink-0 mt-1" />
                  <div className="flex flex-col">
                    <p className="font-medium text-gray-800">Location</p>
                    <p>
                      2nd Floor, Signet Corner
                      <br />
                      S.no. 134+6, Baner
                      <br />
                      Pune – 411045
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl sm:rounded-2xl p-4 sm:p-6 md:p-8">
              <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 sm:mb-6">
                Frequently Asked Questions
              </h3>
              <div className="space-y-3 sm:space-y-4">
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1 sm:mb-2 text-sm sm:text-base">
                    How quickly will you respond?
                  </h4>
                  <p className="text-gray-600 text-xs sm:text-sm">
                    We typically respond to all inquiries within 24 hours during
                    business days.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1 sm:mb-2 text-sm sm:text-base">
                    Do you offer demos?
                  </h4>
                  <p className="text-gray-600 text-xs sm:text-sm">
                    Yes! We offer personalized demos to show you how Cxo Nexus
                    can work for your business.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900 mb-1 sm:mb-2 text-sm sm:text-base">
                    What's your support availability?
                  </h4>
                  <p className="text-gray-600 text-xs sm:text-sm">
                    Our support team is available 24/7 for urgent issues, with
                    regular business hours for general inquiries.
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

export default ContactUs;
