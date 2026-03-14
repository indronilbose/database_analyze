import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronUp } from 'lucide-react';

const CookiePolicy: React.FC = () => {
    const [activeSection, setActiveSection] = useState('');

    // Table of contents sections
    const sections = [
        { id: 'introduction', title: 'Introduction' },
        { id: 'what-are-cookies', title: 'What Are Cookies?' },
        { id: 'types-of-cookies', title: 'Types of Cookies We Use' },
        { id: 'essential-cookies', title: 'Essential Cookies' },
        { id: 'analytics-cookies', title: 'Analytics and Performance Cookies' },
        { id: 'functional-cookies', title: 'Functional Cookies' },
        { id: 'marketing-cookies', title: 'Marketing and Advertising Cookies' },
        { id: 'third-party-cookies', title: 'Third-Party Cookies' },
        { id: 'cookie-management', title: 'Managing Your Cookie Preferences' },
        { id: 'browser-settings', title: 'Browser Settings' },
        { id: 'updates', title: 'Updates to This Policy' },
        { id: 'contact', title: 'Contact Us' }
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

        window.addEventListener('scroll', handleScroll);
        handleScroll(); // Initial check

        return () => window.removeEventListener('scroll', handleScroll);
    }, [sections]);

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const scrollToSection = (sectionId: string) => {
        const element = document.getElementById(sectionId);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    return (
        <div className="min-h-screen bg-white">
            {/* Header */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
                    <div className="flex items-center justify-between">
                        <Link to="/" className="flex items-center">
                            <img
                                src="/cxo_logo.png"
                                alt="Geneilytics"
                                className="h-10 w-auto"
                            />
                        </Link>
                        <Link
                            to="/"
                            className="flex items-center text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
                        >
                            <ArrowLeft className="h-4 w-4 mr-2" />
                            Back to Home
                        </Link>
                    </div>
                </div>
            </header>

            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                {/* Page Title */}
                <div className="text-center mb-12">
                    <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-4">
                        Cookie Policy
                    </h1>
                    <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                        Learn how Geneilytics uses cookies and similar technologies to enhance your experience on our platform.
                    </p>
                    {/* <p className="text-sm text-gray-500 mt-4">
            Last updated: January 15, 2024
          </p> */}
                </div>

                <div className="grid lg:grid-cols-4 gap-8">
                    {/* Table of Contents */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-24 bg-gray-50 rounded-lg p-6">
                            <h3 className="font-semibold text-gray-900 mb-4">Table of Contents</h3>
                            <nav className="space-y-2">
                                {sections.map((section) => (
                                    <button
                                        key={section.id}
                                        onClick={() => scrollToSection(section.id)}
                                        className={`block text-left text-sm transition-colors ${activeSection === section.id
                                            ? 'text-blue-600 font-medium'
                                            : 'text-gray-600 hover:text-gray-900'
                                            }`}
                                    >
                                        {section.title}
                                    </button>
                                ))}
                            </nav>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="lg:col-span-3 space-y-8">
                        <section id="introduction">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Introduction</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    This Cookie Policy explains how Geneilytics ("we," "us," or "our") uses cookies and similar
                                    technologies when you visit our website, use our mobile applications, or interact with our services.
                                </p>
                                <p className="text-gray-700 mb-4">
                                    By using our services, you consent to the use of cookies in accordance with this policy.
                                    If you do not agree to our use of cookies, you should set your browser settings accordingly
                                    or refrain from using our services.
                                </p>
                            </div>
                        </section>

                        <section id="what-are-cookies">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">2. What Are Cookies?</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    Cookies are small text files that are stored on your device (computer, tablet, or mobile phone)
                                    when you visit a website. They are widely used to make websites work more efficiently and to
                                    provide information to website owners.
                                </p>
                                <p className="text-gray-700 mb-4">
                                    Cookies can be "persistent" or "session" cookies. Persistent cookies remain on your device
                                    when you go offline, while session cookies are deleted as soon as you close your web browser.
                                </p>
                                <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-4">
                                    <p className="text-blue-800">
                                        <strong>Note:</strong> We also use similar technologies such as web beacons, pixel tags,
                                        and local storage, which are covered by this policy.
                                    </p>
                                </div>
                            </div>
                        </section>

                        <section id="types-of-cookies">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Types of Cookies We Use</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    We use several types of cookies for different purposes:
                                </p>
                                <div className="grid md:grid-cols-2 gap-6 mb-4">
                                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                                        <h4 className="font-semibold text-green-800 mb-2">Essential Cookies</h4>
                                        <p className="text-green-700 text-sm">
                                            Required for basic website functionality and security
                                        </p>
                                    </div>
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                        <h4 className="font-semibold text-blue-800 mb-2">Analytics Cookies</h4>
                                        <p className="text-blue-700 text-sm">
                                            Help us understand how visitors interact with our website
                                        </p>
                                    </div>
                                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                                        <h4 className="font-semibold text-purple-800 mb-2">Functional Cookies</h4>
                                        <p className="text-purple-700 text-sm">
                                            Enable enhanced functionality and personalization
                                        </p>
                                    </div>
                                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                                        <h4 className="font-semibold text-orange-800 mb-2">Marketing Cookies</h4>
                                        <p className="text-orange-700 text-sm">
                                            Used to deliver relevant advertisements and track campaign performance
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section id="essential-cookies">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">4. Essential Cookies</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    These cookies are necessary for the website to function properly and cannot be disabled.
                                    They do not store any personally identifiable information.
                                </p>
                                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                                    <h4 className="font-semibold text-gray-900 mb-2">Examples of Essential Cookies:</h4>
                                    <ul className="list-disc pl-6 text-gray-700 space-y-1">
                                        <li>Authentication cookies that keep you logged in</li>
                                        <li>Security cookies that protect against fraud and abuse</li>
                                        <li>Load balancing cookies that distribute traffic across servers</li>
                                        <li>Session cookies that maintain your preferences during your visit</li>
                                    </ul>
                                </div>
                                <p className="text-gray-700 mb-4">
                                    <strong>Duration:</strong> Session to 1 year<br />
                                    <strong>Can be disabled:</strong> No (required for website functionality)
                                </p>
                            </div>
                        </section>

                        <section id="analytics-cookies">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">5. Analytics and Performance Cookies</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    These cookies help us understand how visitors interact with our website by collecting
                                    and reporting information anonymously.
                                </p>
                                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                                    <h4 className="font-semibold text-gray-900 mb-2">What We Track:</h4>
                                    <ul className="list-disc pl-6 text-gray-700 space-y-1">
                                        <li>Pages visited and time spent on each page</li>
                                        <li>Traffic sources and user journey</li>
                                        <li>Error rates and performance metrics</li>
                                        <li>Device and browser information</li>
                                    </ul>
                                </div>
                                <p className="text-gray-700 mb-4">
                                    <strong>Services Used:</strong> Google Analytics, Mixpanel<br />
                                    <strong>Duration:</strong> 30 days to 2 years<br />
                                    <strong>Can be disabled:</strong> Yes (via cookie consent or browser settings)
                                </p>
                            </div>
                        </section>

                        <section id="functional-cookies">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Functional Cookies</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    These cookies enable enhanced functionality and personalization, such as remembering
                                    your preferences and settings.
                                </p>
                                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                                    <h4 className="font-semibold text-gray-900 mb-2">Functionality Provided:</h4>
                                    <ul className="list-disc pl-6 text-gray-700 space-y-1">
                                        <li>Language and region preferences</li>
                                        <li>Theme and display settings</li>
                                        <li>Form auto-fill data</li>
                                        <li>User interface customization</li>
                                    </ul>
                                </div>
                                <p className="text-gray-700 mb-4">
                                    <strong>Duration:</strong> 30 days to 1 year<br />
                                    <strong>Can be disabled:</strong> Yes (may affect user experience)
                                </p>
                            </div>
                        </section>

                        <section id="marketing-cookies">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">7. Marketing and Advertising Cookies</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    These cookies are used to track visitors across websites to display relevant and
                                    engaging advertisements.
                                </p>
                                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                                    <h4 className="font-semibold text-gray-900 mb-2">Marketing Activities:</h4>
                                    <ul className="list-disc pl-6 text-gray-700 space-y-1">
                                        <li>Retargeting campaigns</li>
                                        <li>Social media advertising</li>
                                        <li>Email marketing optimization</li>
                                        <li>Conversion tracking</li>
                                    </ul>
                                </div>
                                <p className="text-gray-700 mb-4">
                                    <strong>Services Used:</strong> Facebook Pixel, Google Ads, LinkedIn Insight Tag<br />
                                    <strong>Duration:</strong> 30 days to 2 years<br />
                                    <strong>Can be disabled:</strong> Yes (via cookie consent or browser settings)
                                </p>
                            </div>
                        </section>

                        <section id="third-party-cookies">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Third-Party Cookies</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    Some cookies are placed by third-party services that appear on our pages.
                                    We do not control these cookies and they are subject to the third party's privacy policy.
                                </p>
                                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                                    <h4 className="font-semibold text-gray-900 mb-2">Third-Party Services:</h4>
                                    <ul className="list-disc pl-6 text-gray-700 space-y-1">
                                        <li>Google Analytics (analytics)</li>
                                        <li>Facebook (advertising)</li>
                                        <li>LinkedIn (advertising)</li>
                                        <li>HubSpot (marketing automation)</li>
                                        <li>Intercom (customer support)</li>
                                    </ul>
                                </div>
                                <p className="text-gray-700 mb-4">
                                    We recommend reviewing the privacy policies of these third-party services
                                    to understand how they use cookies and your data.
                                </p>
                            </div>
                        </section>

                        <section id="cookie-management">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Managing Your Cookie Preferences</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    You have several options for managing cookies:
                                </p>
                                <div className="grid md:grid-cols-2 gap-6 mb-4">
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                        <h4 className="font-semibold text-blue-800 mb-2">Cookie Consent Banner</h4>
                                        <p className="text-blue-700 text-sm">
                                            Use our cookie consent banner to accept or reject non-essential cookies
                                        </p>
                                    </div>
                                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                                        <h4 className="font-semibold text-green-800 mb-2">Browser Settings</h4>
                                        <p className="text-green-700 text-sm">
                                            Configure your browser to block or delete cookies
                                        </p>
                                    </div>
                                </div>
                                <p className="text-gray-700 mb-4">
                                    <strong>Important:</strong> Disabling certain cookies may affect the functionality
                                    of our website and your user experience.
                                </p>
                            </div>
                        </section>

                        <section id="browser-settings">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">10. Browser Settings</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    Most web browsers allow you to control cookies through their settings preferences.
                                    Here's how to manage cookies in popular browsers:
                                </p>
                                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                                    <h4 className="font-semibold text-gray-900 mb-2">Browser Instructions:</h4>
                                    <ul className="list-disc pl-6 text-gray-700 space-y-1">
                                        <li><strong>Chrome:</strong> Settings → Privacy and security → Cookies and other site data</li>
                                        <li><strong>Firefox:</strong> Options → Privacy & Security → Cookies and Site Data</li>
                                        <li><strong>Safari:</strong> Preferences → Privacy → Manage Website Data</li>
                                        <li><strong>Edge:</strong> Settings → Cookies and site permissions → Cookies and site data</li>
                                    </ul>
                                </div>
                                <p className="text-gray-700 mb-4">
                                    You can also use browser extensions to block specific types of cookies or
                                    manage your privacy settings more granularly.
                                </p>
                            </div>
                        </section>

                        <section id="updates">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">11. Updates to This Policy</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    We may update this Cookie Policy from time to time to reflect changes in our practices
                                    or for other operational, legal, or regulatory reasons.
                                </p>
                                <p className="text-gray-700 mb-4">
                                    We will notify you of any material changes by posting the updated policy on this page
                                    and updating the "Last updated" date. Your continued use of our services after any
                                    changes constitutes acceptance of the updated policy.
                                </p>
                                <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
                                    <p className="text-yellow-800">
                                        <strong>Tip:</strong> We recommend checking this page periodically to stay informed
                                        about how we use cookies.
                                    </p>
                                </div>
                            </div>
                        </section>

                        <section id="contact">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">12. Contact Us</h2>
                            <div className="prose prose-gray max-w-none">
                                <p className="text-gray-700 mb-4">
                                    If you have any questions about our use of cookies or this Cookie Policy, please contact us:
                                </p>
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <p className="text-gray-700">
                                        <strong>Geneilytics</strong><br />
                                        2nd floor, Signet corner<br />
                                        S.no.134+6, Baner<br />
                                        Pune-411045, India<br />
                                        Email: info@geneilytics.ai<br />
                                        Phone: +91 8888899151
                                    </p>
                                </div>
                                <p className="text-gray-700 mt-4">
                                    For data protection inquiries, you can also contact our Data Protection Officer at: <strong>info@geneilytics.ai</strong>
                                </p>
                            </div>
                        </section>
                    </div>
                </div>
            </div>

            {/* Scroll to Top Button */}
            <button
                onClick={scrollToTop}
                className="fixed bottom-8 right-8 bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 transition-colors z-50"
                aria-label="Scroll to top"
            >
                <ChevronUp className="h-6 w-6" />
            </button>
        </div>
    );
};

export default CookiePolicy;