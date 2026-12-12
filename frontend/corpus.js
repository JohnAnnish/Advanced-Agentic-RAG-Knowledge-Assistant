// =========================================================================
// Demo snapshot of the sample PDFs in backend/data/documents/
// =========================================================================
const CORPUS = [
  {
    id: "ben-1", source: "Benefits_Handbook.pdf", department: "People Operations", page: 1, section: "Health Coverage",
    content: "Eligible full-time employees may participate in the company health insurance program."
  },
  {
    id: "ben-2", source: "Benefits_Handbook.pdf", department: "People Operations", page: 1, section: "Retirement Savings",
    content: "Eligible employees may participate in the company's retirement savings program subject to plan rules."
  },
  {
    id: "ben-3", source: "Benefits_Handbook.pdf", department: "People Operations", page: 1, section: "Learning Allowance",
    content: "Employees may request reimbursement for approved professional courses, conferences, or certifications. The annual learning allowance is INR 25,000 per eligible employee."
  },
  {
    id: "ben-4", source: "Benefits_Handbook.pdf", department: "People Operations", page: 1, section: "Wellness",
    content: "The company provides wellness initiatives that may include fitness programs, health sessions, and employee assistance resources."
  },
  {
    id: "ben-5", source: "Benefits_Handbook.pdf", department: "People Operations", page: 1, section: "Parental Support",
    content: "Eligible employees receive parental leave and related benefits according to company policy and applicable law."
  },

  {
    id: "exp-1", source: "Finance_Expense_Policy.pdf", department: "Finance", page: 1, section: "Meals",
    content: "Reasonable business meals are reimbursable up to INR 1,500 per person per meal unless a different approved limit applies."
  },
  {
    id: "exp-2", source: "Finance_Expense_Policy.pdf", department: "Finance", page: 1, section: "Local Travel",
    content: "Approved local business travel may be reimbursed for public transportation, approved ride services, parking, and tolls when supported by receipts."
  },
  {
    id: "exp-3", source: "Finance_Expense_Policy.pdf", department: "Finance", page: 1, section: "Accommodation",
    content: "Domestic hotel accommodation is reimbursable up to INR 6,000 per night for standard employees unless a higher limit is approved."
  },
  {
    id: "exp-4", source: "Finance_Expense_Policy.pdf", department: "Finance", page: 1, section: "Submission Deadline",
    content: "Expense claims should normally be submitted within 30 calendar days after the expense is incurred."
  },
  {
    id: "exp-5", source: "Finance_Expense_Policy.pdf", department: "Finance", page: 1, section: "Approval",
    content: "Claims require manager approval and may be reviewed by Finance."
  },

  {
    id: "trv-1", source: "Finance_Travel_Reimbursement.pdf", department: "Finance", page: 1, section: "Air Travel",
    content: "Economy-class airfare should be selected for domestic travel. International travel class follows the applicable travel authorization."
  },
  {
    id: "trv-2", source: "Finance_Travel_Reimbursement.pdf", department: "Finance", page: 1, section: "Ground Transportation",
    content: "Employees may use public transport or approved ride services. Rental cars require prior approval except where operationally necessary."
  },
  {
    id: "trv-3", source: "Finance_Travel_Reimbursement.pdf", department: "Finance", page: 1, section: "Per Diem",
    content: "For approved overnight domestic travel, the standard meal allowance is INR 1,500 per day when meals are not provided."
  },
  {
    id: "trv-4", source: "Finance_Travel_Reimbursement.pdf", department: "Finance", page: 1, section: "Advance Approval",
    content: "Travel should be approved before booking whenever reasonably possible."
  },
  {
    id: "trv-5", source: "Finance_Travel_Reimbursement.pdf", department: "Finance", page: 1, section: "Receipts",
    content: "Itemized receipts should be retained and submitted with the expense claim."
  },

  {
    id: "emp-1", source: "HR_Employee_Handbook.pdf", department: "Human Resources", page: 1, section: "Working Hours",
    content: "The standard working schedule is Monday through Friday, 9:00 AM to 6:00 PM, including a one-hour meal break. Certain teams may follow approved shift schedules."
  },
  {
    id: "emp-2", source: "HR_Employee_Handbook.pdf", department: "Human Resources", page: 1, section: "Annual Leave",
    content: "Full-time employees receive 20 days of paid annual leave per completed calendar year. Leave should normally be requested at least five working days in advance."
  },
  {
    id: "emp-3", source: "HR_Employee_Handbook.pdf", department: "Human Resources", page: 1, section: "Sick Leave",
    content: "Employees may take up to 12 days of paid sick leave per calendar year, subject to applicable law and company procedures."
  },
  {
    id: "emp-4", source: "HR_Employee_Handbook.pdf", department: "Human Resources", page: 1, section: "Remote Work",
    content: "Eligible employees may work remotely up to three days per week when approved by their manager."
  },
  {
    id: "emp-5", source: "HR_Employee_Handbook.pdf", department: "Human Resources", page: 1, section: "Professional Conduct",
    content: "Employees are expected to communicate respectfully, protect confidential information, avoid conflicts of interest, and comply with company policies."
  },

  {
    id: "lve-1", source: "HR_Leave_Policy.pdf", department: "Human Resources", page: 1, section: "Annual Leave Entitlement",
    content: "Employees working a standard full-time schedule receive 20 paid annual leave days per calendar year. New employees receive a prorated entitlement based on their joining date."
  },
  {
    id: "lve-2", source: "HR_Leave_Policy.pdf", department: "Human Resources", page: 1, section: "Request Process",
    content: "Employees should submit leave through the HR portal at least five working days before the intended start date."
  },
  {
    id: "lve-3", source: "HR_Leave_Policy.pdf", department: "Human Resources", page: 1, section: "Carry Forward",
    content: "Up to 5 unused annual leave days may be carried into the following calendar year. Carried-forward days should normally be used by March 31."
  },
  {
    id: "lve-4", source: "HR_Leave_Policy.pdf", department: "Human Resources", page: 1, section: "Emergency Leave",
    content: "For an unexpected emergency, employees should notify their manager as soon as reasonably possible."
  },
  {
    id: "lve-5", source: "HR_Leave_Policy.pdf", department: "Human Resources", page: 1, section: "Public Holidays",
    content: "Company holidays are published annually. Public holidays are handled according to applicable law and company procedure."
  },

  {
    id: "rec-1", source: "HR_Recruitment_Policy.pdf", department: "Human Resources", page: 1, section: "Recruitment Process",
    content: "Open roles are approved by the relevant department head and People Operations. Candidates may be evaluated through application review, assessments, interviews, and reference checks."
  },
  {
    id: "rec-2", source: "HR_Recruitment_Policy.pdf", department: "Human Resources", page: 1, section: "Candidate Data",
    content: "Recruitment records must be handled confidentially and accessed only by authorized personnel."
  },
  {
    id: "rec-3", source: "HR_Recruitment_Policy.pdf", department: "Human Resources", page: 1, section: "Onboarding",
    content: "New employees complete identity verification, employment documentation, policy acknowledgements, security training, and role-specific onboarding."
  },
  {
    id: "rec-4", source: "HR_Recruitment_Policy.pdf", department: "Human Resources", page: 1, section: "Probation",
    content: "Unless a contract states otherwise, new employees complete a six-month probationary period."
  },

  {
    id: "aup-1", source: "IT_Acceptable_Use_Policy.pdf", department: "Information Technology", page: 1, section: "Permitted Use",
    content: "Reasonable personal use is allowed when it does not interfere with work, create security risk, consume excessive resources, or violate company policy or law."
  },
  {
    id: "aup-2", source: "IT_Acceptable_Use_Policy.pdf", department: "Information Technology", page: 1, section: "Prohibited Activities",
    content: "Users must not use company systems for unlawful activity, unauthorized access, harassment, malware distribution, credential theft, or bypassing security controls."
  },
  {
    id: "aup-3", source: "IT_Acceptable_Use_Policy.pdf", department: "Information Technology", page: 1, section: "Software Installation",
    content: "Employees must obtain approval before installing unapproved software on managed company devices."
  },
  {
    id: "aup-4", source: "IT_Acceptable_Use_Policy.pdf", department: "Information Technology", page: 1, section: "Monitoring",
    content: "Company systems may be monitored for security, operational, compliance, and troubleshooting purposes in accordance with applicable law."
  },

  {
    id: "sec-1", source: "IT_Security_Policy.pdf", department: "Information Technology", page: 1, section: "Password Requirements",
    content: "Passwords must be at least 12 characters and should be unique to company systems. Employees must not share passwords. Multi-factor authentication is required for systems that support it."
  },
  {
    id: "sec-2", source: "IT_Security_Policy.pdf", department: "Information Technology", page: 1, section: "Device Security",
    content: "Company laptops must use approved endpoint protection, automatic screen locking, and current operating-system security updates."
  },
  {
    id: "sec-3", source: "IT_Security_Policy.pdf", department: "Information Technology", page: 1, section: "Phishing",
    content: "Employees must treat unexpected links, attachments, login requests, and payment instructions with caution."
  },
  {
    id: "sec-4", source: "IT_Security_Policy.pdf", department: "Information Technology", page: 1, section: "Access Control",
    content: "Access is granted according to job responsibilities and least-privilege principles."
  },
  {
    id: "sec-5", source: "IT_Security_Policy.pdf", department: "Information Technology", page: 1, section: "Incident Reporting",
    content: "Suspected security incidents must be reported immediately to the security team."
  }
];
