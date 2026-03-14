# utils/currency.py
import re
from typing import Optional

BASE_CURRENCY = "USD"  # or whatever your base is

SUPPORTED_CURRENCIES = {
    "HKD": "Hong Kong Dollar",
    "INR": "Indian Rupee",
    "USD": "US Dollar",
    "EUR": "Euro",
    "GBP": "British Pound",
    "AED": "UAE Dirham"
    # add others as needed
}

def normalize_currency(code: str) -> Optional[str]:
    """Normalize and validate currency code"""
    if not code:
        return None
    code = code.upper().strip()
    return code if code in SUPPORTED_CURRENCIES else None

def detect_currency_in_question(question: str) -> Optional[str]:
    """Detect if user asked for a specific currency in the question"""
    if not question:
        return None
    
    q = question.upper()
    for code in SUPPORTED_CURRENCIES:
        if code in q or SUPPORTED_CURRENCIES[code].upper() in q:
            patterns = [
                rf'\bin\s+{code}\b',
                rf'\bto\s+{code}\b',
                rf'\bin\s+{SUPPORTED_CURRENCIES[code].upper()}\b',
                rf'\b{SUPPORTED_CURRENCIES[code].upper()}\b',
            ]
            for pat in patterns:
                if re.search(pat, q):
                    return code
    return None

def get_currency_instruction(currency: Optional[str]) -> str:
    """Generate prompt instruction for currency conversion"""
    if not currency or currency == BASE_CURRENCY:
        return ""
    
    return f"""
IMPORTANT CURRENCY CONVERSION RULE:
- All monetary values in the original data are stored in {BASE_CURRENCY}.
- The user wants all amounts shown in {currency} ({SUPPORTED_CURRENCIES[currency]}).
- Convert EVERY monetary value using current approximate exchange rates.
- Mention the conversion rate you used once (example: "1 {BASE_CURRENCY} ≈ 85 {currency}").
- Show ALL final numbers and totals in {currency} only.
- Do NOT show original {BASE_CURRENCY} values unless specifically asked.
"""