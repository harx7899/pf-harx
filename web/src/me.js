/* Everything about Harshal that the About and Resume windows show. */
export const EMAIL = 'harshal.pawarwork03@gmail.com', LINKEDIN = 'https://www.linkedin.com/in/harshal-pawar', PDF = 'assets/Harshal_Pawar_Resume.pdf';
export const ABOUT = ['I am a Software Tester at Rugr SIL (formerly Saraswat InfoTech), testing core banking and payment-switch software for banks. My work sits at the point where a card tap, a UPI request or an IMPS transfer becomes a debit or a credit, where a wrong response code or a missed reversal leaves a customer’s money in the wrong place.',
  'I joined in ATM Technical Support, where I monitored transactions and raised disputes. Then I moved to Software, and began building my own tools with the help of AI.',
  'I test these flows end to end: the message the switch sends, the answer the core banking system returns, and the balance left in the database. I have supported NPCI certification and RBI-compliance releases, and I work with developers, partner banks and NPCI teams to get defects fixed at the root.'];
export const AI_NOTE = 'I built these apps with an AI coding assistant, which wrote the code with me. The problems, the test scenarios and the banking rules come from my own testing work: I decided what each app should do, guided the AI step by step and tested every feature.';
export const SKILLS = [['Testing', 'Functional, end-to-end, system integration (SIT), regression, API, negative and boundary testing, test case design, defect management, root cause analysis'],
  ['Payments and banking', 'ISO 8583 (MTI, bitmaps, DE 39 response codes, 0200 / 0420 reversal flows), ATM / POS / e-commerce switch, UPI, IMPS, NPCI response codes and certification, RBI circulars, core banking (Swiftcore 6.3)'],
  ['Tools', 'Postman, SQL (MySQL, SQLDBX), Azure DevOps, Redmine, MS Excel'],
  ['Automation', 'Python, TCP/IP sockets, Tkinter, Flask, unittest, PyInstaller, JSON-driven test data, AI-assisted development'],
  ['Support', 'L1 / L2 environment support, database server validation, test data preparation']];
export const SUMMARY = 'QA Engineer with 4+ years of experience testing core banking and payment-switch systems at Rugr SIL (formerly Saraswat InfoTech). Tests transactions end to end, from the ISO 8583 message on the wire to the posting in the core banking system, across ATM, POS, e-commerce, UPI and IMPS channels, and supports NPCI certification and RBI-compliance releases. Strong in SQL-based backend validation, API testing with Postman and defect life-cycle management in Azure DevOps and Redmine. Built a Python ISO 8583 simulator with 230 automated test cases and a mock core banking host that tests switch–CBS integrations without moving real money.';
export const JOB = { title: 'Software Tester', at: 'Rugr SIL (formerly Saraswat InfoTech Pvt. Ltd.)', when: 'Aug 2022 – Present', did: [
  'Joined in ATM Technical Support, monitoring transactions and raising disputes, then moved to Software as a tester.',
  'Execute functional, integration and regulatory test suites across enterprise banking applications, keeping releases compliant with RBI circulars and NPCI certification standards.',
  'Validate web and database server transactions with SQL (MySQL, SQLDBX) to confirm data integrity, backend consistency and payload accuracy.',
  'Test web-service endpoints in Postman, covering payload structures, response codes and error handling across financial transaction interfaces.',
  'Log and track defects in Azure DevOps and Redmine, coordinating with developers, partner banks and NPCI teams through to resolution.',
  'Run root cause analysis on recurring failures, shortening defect resolution cycles and preventing repeat issues in production.',
  'Provide L1 / L2 support for staging and test environments, troubleshooting defects to keep QA environments available.',
  'Author and maintain test scenarios, test cases and execution reports with end-to-end traceability for audit readiness.'] };
export const PROJECTS = [['NPCI e-commerce (ECOM) certification', 'End-to-end testing to meet NPCI’s e-commerce certification and regulatory mandates.'],
  ['IMPS go-live', 'Coordinated testing between the banking switch and core systems, and validated real-time IMPS settlement through implementation.'],
  ['Core banking, Swiftcore 6.3', 'Validated financial voucher entries, customer creation workflows and facility provisioning.'],
  ['IBCB portal', 'Verified functionality, security layers and access controls for compliance with RBI circulars.'],
  ['ATM switch and tax processing', 'ICD and tax-reduction testing for ATM platforms, verifying transaction accuracy and banking tax norms.']];
export const EDUCATION = [['B.Sc. Information Technology', 'Pillai College of Arts, Commerce & Science, University of Mumbai', '2021 · CGPA 6.27'],
  ['HSC (Class XII)', 'D.B.J. College, Chiplun, Maharashtra State Board', '2017 · 53.85%'], ['SSC (Class X)', 'Mary Matha School, Chiplun, Maharashtra State Board', '2015 · 81.20%'],
  ['Software Testing Professional Certification', 'Six-month course in manual testing, SDLC/STLC and the defect life cycle', '2022']];
