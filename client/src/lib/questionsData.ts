import {
    BarChart3, PieChart, DollarSign, FileText, Clock,
    Users, Database, TrendingUp, AlertTriangle, Calendar,
    Activity, Shield, Zap, Search
} from 'lucide-react';

// 🟩 Dashboard questions
export const dashboardQuestions = [
    'Show me the claims dashboard',
    'Show me dashboard for Compliance / Penalty KPIs',
    'Show me dashboard for provider and network',
    'Show me dashboard for policy and customers',
    'Show me dashboard for Invoice / Purchase order KPIs',
];

// 🟩 Analytical question sets
export const oldQuestions = [
    // 'What is the total claimed amount for the current fiscal year? (Claimed Amount)',
    'What is the total approved amount? (Approved Amount)',
    'How much has been reimbursed to policyholders/providers? (Reimbursement)',
    'Which providers generate the highest claim volumes? (Provider Name)',
    'What is the average claim size per policy or per product? (Claimed Amount, Product Name)',
    'What is the claim approval rate and how has it trended over time? (Claimed Amount, Approved Amount)',
    'What is the total amount denied, and which products contributed most? (Denied Amount, Product Name)',
    'What is the average processing time per claim from admission to settlement? (Admission Date, SettledDate)',
    'How many claims are still pending approval, and what is their total value? (Pending Status, Claimed Amount)',
    'What is the average time to approve a claim? (Admission Date, Approved Amount)',
    'How many claims were non-network, and what is their cost impact? (Non-Network Provider, Claimed Amount)',
    'Are there any late settlements beyond DueDate, and what is the total financial exposure? (ProcessedDate, DueDate)',
    'Which departments or service types are associated with higher claim costs? (Department Section, Claimed Amount)',
    'How much exposure comes from pending or high-value claims? (Claimed Amount, Pending Status)',
    'Which providers have the highest denied claims, and does this indicate potential risk? (Provider Name, Denied Amount)',
];

// 🟩 Additional analytical questions (with 4 removed)
export const additionalQuestions = [
    'How has the total premium collected changed month-over-month (MoM) and year-over-year (YoY)?',
    //   Removed: 'What is the year-to-date (YTD) premium compared to the same period last year?'
    'What is the trend in policy renewals over the past 12 months?',
    'How many new policies were issued each month in the last two years?',
    //   Removed: 'What is the customer retention rate this year versus last year?'
    'What is the average time taken to settle a claim, and how has it changed quarterly?',
    'What is the claim frequency trend (number of claims per 100 policies) over time?',
    'How has the claim amount paid evolved over the past 5 years?',
    'What is the loss ratio (claims paid ÷ premium earned) trend over time?',
    'What is the rolling 3-month average of claim amounts?',
    'How does the claim severity (average claim cost) vary over time by product type?',
    'What is the policy lapse rate (non-renewals) month-over-month?',
    'What is the cumulative premium growth rate since the start of the financial year?',
    'How does the expense ratio (expenses ÷ earned premium) change quarter-over-quarter?',
    'What is the average customer lifetime in years, and how has it changed over time?',
    //   Removed: 'What are the seasonal patterns in claim volumes across the past three years?'
    'What is the quarterly trend in new customer acquisitions?',
    'Compare net underwriting income this quarter versus the same quarter last year.',
    'What percentage of claims remain open for more than 90 days each month?',
    //   Removed: 'Based on historical data, what is the forecasted premium income for the next quarter?'
];

// 🟩 Categorized questions
export const claimsQuestions = [
    ...oldQuestions,
    additionalQuestions[3],
    additionalQuestions[4],
    additionalQuestions[5],
    additionalQuestions[7],
    additionalQuestions[8],
    additionalQuestions[12],
    additionalQuestions[14],
];

export const policiesQuestions = [
    additionalQuestions[1],
    additionalQuestions[2],
    additionalQuestions[9],
    additionalQuestions[13],
];

export const financialsQuestions = [
    additionalQuestions[11],
    additionalQuestions[6],
    additionalQuestions[10],
    additionalQuestions[0],
    additionalQuestions[15],
];

// 🟩 Combined analytical list
export const analyticalQuestions = [
    ...claimsQuestions,
    ...policiesQuestions,
    ...financialsQuestions,
];

// 🟩 Map for quick lookup
export const questionToCategory: { [key: string]: string } = {};
dashboardQuestions.forEach(q => questionToCategory[q] = 'Dashboards');
claimsQuestions.forEach(q => questionToCategory[q] = 'Claims');
policiesQuestions.forEach(q => questionToCategory[q] = 'Policies');
financialsQuestions.forEach(q => questionToCategory[q] = 'Financials');

// 🟩 Icons and Colors
export const icons = [
    BarChart3, PieChart, DollarSign, FileText, Clock, Users,
    Database, TrendingUp, AlertTriangle, Calendar, Activity,
    Shield, Zap, Search
];
export const colors = [
    'text-orange-500', 'text-green-500', 'text-blue-500', 'text-purple-500',
    'text-red-500', 'text-yellow-500', 'text-indigo-500', 'text-pink-500',
    'text-emerald-500', 'text-cyan-500'
];