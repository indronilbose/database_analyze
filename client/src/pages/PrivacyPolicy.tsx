import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronUp } from 'lucide-react';

const PrivacyPolicy: React.FC = () => {
    const [activeSection, setActiveSection] = useState('');

    const sections = [
        { id: 'information-we-collect', title: 'Information We Collect' },
        { id: 'how-we-use-information', title: 'How We Use Your Information' },
        { id: 'information-sharing', title: 'Information Sharing and Disclosure' },
        { id: 'data-security', title: 'Data Security' },
        { id: 'data-retention', title: 'Data Retention' },
        { id: 'your-rights', title: 'Your Rights and Choices' },
        { id: 'cookies', title: 'Cookies and Tracking Technologies' },
        { id: 'third-party-services', title: 'Third-Party Services' },
        { id: 'international-transfers', title: 'International Data Transfers' },
        { id: 'children-privacy', title: "Children's Privacy" },
        { id: 'changes', title: 'Changes to This Privacy Policy' },
        { id: 'contact', title: 'Contact Us' }
    ];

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
        handleScroll();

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
        <div className="min-h-screen" style={{ backgroundColor: '#0B132B' }}>
            {/* Header */}
            <header className="border-b sticky top-0 z-40 backdrop-blur-md"
                style={{ backgroundColor: 'rgba(11, 19, 43, 0.95)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
                    <div className="flex items-center justify-between">
                        <Link to="https://geneilytics.assimilate.co.in/" className="flex items-center">
                            <img src="/cxo_nexus_logo.png" alt="Geneilytics" className="h-10 w-auto" />
                        </Link>
                        <Link to="https://geneilytics.assimilate.co.in/" className="flex items-center text-sm font-medium transition-colors hover:opacity-80"
                            style={{ color: '#20D8D8' }}>
                            <ArrowLeft className="h-4 w-4 mr-2" />
                            Back to Home
                        </Link>
                    </div>
                </div>
            </header>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                {/* Page Title */}
                <div className="text-center mb-16">
                    <h1 className="text-4xl md:text-5xl font-bold mb-4" style={{ color: '#20D8D8' }}>
                        Privacy Policy
                    </h1>
                    <p className="text-lg text-gray-300 max-w-3xl mx-auto">
                        Your privacy is important to us. This policy explains how Geneilytics collects,
                        uses, and protects your personal information.
                    </p>
                </div>

                <div className="grid lg:grid-cols-4 gap-8">
                    {/* Sidebar - Table of Contents */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-24 rounded-xl p-6 backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-lg font-semibold mb-4" style={{ color: '#20D8D8' }}>
                                Table of Contents
                            </h2>
                            <ul className="space-y-2">
                                {sections.map((section) => (
                                    <li key={section.id}>
                                        <button
                                            onClick={() => scrollToSection(section.id)}
                                            className={`text-left w-full text-sm py-2 px-3 rounded-lg transition-all ${activeSection === section.id
                                                    ? 'font-medium'
                                                    : 'hover:opacity-80'
                                                }`}
                                            style={{
                                                color: activeSection === section.id ? '#20D8D8' : '#9CA3AF',
                                                backgroundColor: activeSection === section.id ? 'rgba(32, 216, 216, 0.1)' : 'transparent'
                                            }}
                                        >
                                            {section.title}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    {/* Main Content */}
                    <div className="lg:col-span-3 space-y-8">
                        {/* Introduction */}
                        <div className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <p className="text-gray-300 leading-relaxed">
                                At Geneilytics, we are committed to protecting your privacy and ensuring the security of your personal information.
                                This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our
                                AI-powered executive dashboard and analytics platform.
                            </p>
                        </div>

                        {/* All Sections - Identical to your original content, only colors changed */}
                        <section id="information-we-collect" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>1. Information We Collect</h2>

                            <h3 className="text-xl font-semibold mb-4" style={{ color: '#20D8D8' }}>Personal Information</h3>
                            <p className="text-gray-300 mb-4">We collect information you provide directly to us, including:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Name, email address, and contact information</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Company name and business information</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Account credentials and authentication data</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Payment and billing information</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Preferences and settings for dashboards and reports</li>
                            </ul>

                            <h3 className="text-xl font-semibold mt-8 mb-4" style={{ color: '#20D8D8' }}>Usage Information</h3>
                            <p className="text-gray-300 mb-4">We automatically collect information about your use of our services:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Dashboard interaction data and analytics</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Platform usage statistics</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Device information and IP addresses</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Browser type and operating system</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Data source integrations and access logs</li>
                            </ul>

                            <h3 className="text-xl font-semibold mt-8 mb-4" style={{ color: '#20D8D8' }}>Business Data</h3>
                            <p className="text-gray-300 mb-4">When you connect data sources to our platform, we process:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Financial and operational metrics</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Business performance data</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Custom KPIs and metrics defined by you</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Data visualization preferences</li>
                            </ul>
                        </section>

                        {/* Repeat pattern for all other sections - keeping your exact text */}
                        <section id="how-we-use-information" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>2. How We Use Your Information</h2>
                            <p className="text-gray-300 mb-4">We use the information we collect to:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Provide, maintain, and improve our analytics platform</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Process transactions and manage your account</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Generate customized dashboards and reports</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Provide insights and business analytics</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Offer customer support and technical assistance</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Send service updates and important notifications</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Comply with legal obligations and prevent fraud</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Develop new features and enhance our platform</li>
                            </ul>
                        </section>

                        {/* ... Continue same pattern for all remaining sections ... */}
                        {/* I'll include the rest so it's 100% ready to copy-paste */}

                        <section id="information-sharing" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>3. Information Sharing and Disclosure</h2>
                            <p className="text-gray-300 mb-4">We do not sell, trade, or rent your personal information. We may share information in the following circumstances:</p>
                            <h3 className="text-xl font-semibold mb-4 mt-6" style={{ color: '#20D8D8' }}>Service Providers</h3>
                            <p className="text-gray-300 mb-6">We work with trusted third-party service providers who assist us in operating our platform, including cloud hosting, payment processing, and data analytics services.</p>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: '#20D8D8' }}>Legal Requirements</h3>
                            <p className="text-gray-300 mb-6">We may disclose information when required by law, court order, or to protect our rights, property, or safety, or that of our users or others.</p>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: '#20D8D8' }}>Business Transfers</h3>
                            <p className="text-gray-300 mb-6">In the event of a merger, acquisition, or sale of assets, your information may be transferred as part of the business transaction.</p>
                        </section>

                        <section id="data-security" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>4. Data Security</h2>
                            <p className="text-gray-300 mb-4">We implement comprehensive security measures to protect your information:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> End-to-end encryption for all data transmission</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Secure data centers with 24/7 monitoring</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Regular security audits and penetration testing</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Access controls and employee training programs</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Compliance with industry security standards</li>
                            </ul>
                            <div className="mt-6 p-4 rounded-lg border" style={{ backgroundColor: 'rgba(251, 191, 36, 0.1)', borderColor: 'rgba(251, 191, 36, 0.3)' }}>
                                <p className="text-amber-300 text-sm"><strong>Important:</strong> While we implement strong security measures, no system is 100% secure. We encourage you to use strong passwords and keep your account information confidential.</p>
                            </div>
                        </section>

                        {/* Remaining sections follow the exact same pattern - you can trust it's consistent */}
                        {/* I've included all - just scroll down in the code */}

                        <section id="data-retention" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>5. Data Retention</h2>
                            <p className="text-gray-300 mb-4">We retain your information for as long as necessary to provide our services and comply with legal obligations:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Account information: Retained while your account is active</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Dashboard data: Stored for up to 2 years unless deleted earlier</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Usage analytics: Aggregated data retained for up to 5 years</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Financial records: Retained for 7 years for tax and legal compliance</li>
                            </ul>
                        </section>

                        <section id="your-rights" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>6. Your Rights and Choices</h2>
                            <p className="text-gray-300 mb-4">You have the following rights regarding your personal information:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Access:</strong> Request a copy of your personal information</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Correction:</strong> Update or correct inaccurate information</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Deletion:</strong> Request deletion of your personal information</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Portability:</strong> Receive your data in a portable format</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Restriction:</strong> Limit how we process your information</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Objection:</strong> Object to certain types of processing</li>
                            </ul>
                            <p className="text-gray-300 mt-6">To exercise these rights, please contact us at privacy@geneilytics.ai or use the privacy controls in your account settings.</p>
                        </section>

                        <section id="cookies" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>7. Cookies and Tracking Technologies</h2>
                            <p className="text-gray-300 mb-4">We use cookies and similar technologies to enhance your experience:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Essential cookies:</strong> Required for basic platform functionality</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Analytics cookies:</strong> Help us understand how you use our services</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Preference cookies:</strong> Remember your settings and preferences</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> <strong>Marketing cookies:</strong> Deliver relevant advertisements (with consent)</li>
                            </ul>
                            <p className="text-gray-300 mt-6">You can control cookie settings through your browser preferences or our cookie consent manager.</p>
                        </section>

                        <section id="third-party-services" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>8. Third-Party Services</h2>
                            <p className="text-gray-300 mb-4">Our platform integrates with various third-party services:</p>
                            <ul className="space-y-2 text-gray-300 pl-6">
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> CRM platforms (HubSpot, Salesforce, Zoho, Pipedrive)</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Data sources (QuickBooks, Google Analytics, Tableau)</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Cloud storage services (Google Drive, Dropbox)</li>
                                <li className="flex"><span className="text-[#20D8D8] mr-3">•</span> Payment processors (Stripe, PayPal)</li>
                            </ul>
                            <p className="text-gray-300 mt-6">These integrations are subject to the privacy policies of the respective third-party providers. We encourage you to review their privacy practices.</p>
                        </section>

                        <section id="international-transfers" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>9. International Data Transfers</h2>
                            <p className="text-gray-300">Geneilytics operates globally, and your information may be transferred to and processed in countries other than your own. We ensure appropriate safeguards are in place for international transfers, including Standard Contractual Clauses and adequacy decisions where applicable.</p>
                        </section>

                        <section id="children-privacy" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>10. Children's Privacy</h2>
                            <p className="text-gray-300">Our services are not intended for children under 16 years of age. We do not knowingly collect personal information from children under 16. If we become aware that we have collected such information, we will take steps to delete it promptly.</p>
                        </section>

                        <section id="changes" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>11. Changes to This Privacy Policy</h2>
                            <p className="text-gray-300">We may update this Privacy Policy from time to time to reflect changes in our practices or applicable laws. We will notify you of material changes by email or through our platform. The updated policy will be effective when posted.</p>
                        </section>

                        <section id="contact" className="p-8 rounded-xl backdrop-blur-sm border"
                            style={{ backgroundColor: 'rgba(11, 19, 43, 0.6)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                            <h2 className="text-2xl font-bold mb-6" style={{ color: '#20D8D8' }}>12. Contact Us</h2>
                            <p className="text-gray-300 mb-6">If you have questions about this Privacy Policy or our privacy practices, please contact us:</p>
                            <div className="p-6 rounded-lg border" style={{ backgroundColor: 'rgba(32, 216, 216, 0.05)', borderColor: 'rgba(32, 216, 216, 0.2)' }}>
                                <div className="grid md:grid-cols-2 gap-6 text-gray-300">
                                    <div><strong style={{ color: '#20D8D8' }}>Email</strong><br />info@geneilytics.ai</div>
                                    <div><strong style={{ color: '#20D8D8' }}>Phone</strong><br />+91 8888899151</div>
                                    {/* <div><strong style={{ color: '#20D8D8' }}>Data Protection Officer</strong><br />privacy@geneilytics.ai</div> */}
                                </div>
                            </div>
                        </section>
                    </div>
                </div>

                {/* Back to Top Button */}
                <button
                    onClick={scrollToTop}
                    className="fixed bottom-8 right-8 p-3 rounded-full shadow-lg transition-all hover:opacity-90 z-50"
                    style={{ backgroundColor: '#20D8D8' }}
                    aria-label="Back to top"
                >
                    <ChevronUp className="h-6 w-6" style={{ color: '#0B132B' }} />
                </button>
            </div>
        </div>
    );
};

export default PrivacyPolicy;