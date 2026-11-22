"""Builds the two demo PDFs in raw/ from the text below.

Run once when the demo data is created. raw/ is immutable after that, so a
change to this text means a new dated drop, never an overwrite.
Needs: pip install reportlab
"""
import sys
from pathlib import Path
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer

ROOT = Path(__file__).resolve().parents[2]

DOCS = {
    "raw/halden-goods/2026-11-20/privacy-policy.pdf": [
        ("h1", "Halden Goods Privacy Policy"),
        ("p", "Effective date: March 1, 2026"),
        ("p", "This policy explains what personal information Halden Goods collects, how we use it, and the choices you have."),
        ("h2", "Information we collect"),
        ("p", "We collect the information you give us when you create an account or place an order, including your name, email address, shipping address and phone number. Payment card details are handled by our payment processor and are never stored on our servers."),
        ("h2", "How we use your information"),
        ("p", "We use your information to process orders, provide customer support, and send order updates. We send marketing emails only if you opt in, and every marketing email includes an unsubscribe link."),
        ("h2", "Sharing"),
        ("p", "We do not sell your personal information. We share it only with service providers who help us run our business, such as shipping carriers and our payment processor, and only for that purpose."),
        ("h2", "Data retention"),
        ("p", "We keep order records for 7 years to meet tax and accounting requirements. If you close your account, we delete your profile information within 30 days, except for records we are required to keep."),
        ("h2", "Your choices"),
        ("p", "You can request a copy of your data or ask us to delete it by emailing privacy@haldengoods.example. We respond to verified requests within 30 days."),
        ("h2", "Cookies"),
        ("p", "We use cookies to keep you signed in and to remember your cart. Analytics cookies are used only if you accept them in our cookie banner."),
    ],
    "raw/brightwater-labs/2026-11-20/security-policy.pdf": [
        ("h1", "Brightwater Labs Information Security Policy"),
        ("p", "Version 2.0, effective July 1, 2026. Owner: Security team."),
        ("h2", "Accounts and passwords"),
        ("p", "All company accounts must use single sign-on with multi-factor authentication. Hardware security keys are required for anyone with production access."),
        ("h2", "Devices"),
        ("p", "Company laptops must have full-disk encryption enabled and must lock automatically after 5 minutes of inactivity. Personal devices may not be used to access production systems."),
        ("h2", "Production access"),
        ("p", "Production access is granted only to the on-call rotation and the Platform team, and is reviewed every quarter. Access for anyone who leaves the company is removed within 24 hours."),
        ("h2", "Customer data"),
        ("p", "Customer data must never be copied to local machines, personal storage or third-party tools that have not passed a security review."),
        ("h2", "Reporting a security issue"),
        ("p", "Report a suspected security issue to security@brightwaterlabs.example or in the #security channel within 1 hour of noticing it. If you suspect customer data is exposed, also declare a SEV1 incident."),
    ],
}

def build(path, blocks):
    styles = getSampleStyleSheet()
    style = {"h1": styles["Title"], "h2": styles["Heading2"], "p": styles["BodyText"]}
    story = []
    for kind, text in blocks:
        story.append(Paragraph(text, style[kind]))
        story.append(Spacer(1, 6))
    out = ROOT / path
    if out.exists() and "--force" not in sys.argv:
        print(f"skip {path} (exists; raw/ is immutable)")
        return
    out.parent.mkdir(parents=True, exist_ok=True)
    SimpleDocTemplate(str(out), pagesize=letter, title=blocks[0][1], author="Canon demo data").build(story)
    print(f"wrote {path}")

if __name__ == "__main__":
    for path, blocks in DOCS.items():
        build(path, blocks)
