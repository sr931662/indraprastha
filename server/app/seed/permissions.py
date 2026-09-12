"""The permission catalogue and the default roles built from it.

Permissions are the vocabulary; roles are sentences in it. Adding a capability
means adding a code here and granting it to a role — not editing a route.
"""

from __future__ import annotations

# (code, label, module)
PERMISSIONS: list[tuple[str, str, str]] = [
    # ---- identity
    ("auth.user.read", "View team members", "auth"),
    ("auth.user.write", "Create and edit team members", "auth"),
    ("auth.role.read", "View roles and permissions", "auth"),
    ("auth.role.write", "Create and edit roles", "auth"),
    ("auth.audit.read", "Read the audit log", "auth"),
    # ---- console
    ("dashboard.read", "See the dashboard", "dashboard"),
    # ---- CMS
    ("cms.read", "View content, including drafts", "cms"),
    ("cms.write", "Create and edit content", "cms"),
    ("cms.publish", "Publish, unpublish and schedule content", "cms"),
    ("cms.delete", "Delete content", "cms"),
    ("cms.media.write", "Upload and manage media", "cms"),
    ("cms.settings.write", "Change site settings", "cms"),
    # ---- CRM
    ("crm.lead.read", "View leads", "crm"),
    ("crm.lead.write", "Edit and assign leads", "crm"),
    ("crm.deal.read", "View deals and pipelines", "crm"),
    ("crm.deal.write", "Create and move deals", "crm"),
    ("crm.contact.read", "View companies and contacts", "crm"),
    ("crm.contact.write", "Edit companies and contacts", "crm"),
    ("crm.task.read", "View tasks", "crm"),
    ("crm.task.write", "Create and complete tasks", "crm"),
    ("crm.application.read", "View job applications", "crm"),
    ("crm.application.write", "Progress job applications", "crm"),
    # ---- ERP
    ("erp.read", "View ERP records", "erp"),
    ("erp.write", "Create and edit ERP records", "erp"),
    ("erp.vendor.write", "Manage vendors", "erp"),
    ("erp.po.write", "Raise purchase orders", "erp"),
    ("erp.po.approve", "Approve purchase orders", "erp"),
    ("erp.invoice.write", "Create and issue invoices", "erp"),
    ("erp.payment.write", "Record payments", "erp"),
    ("erp.expense.approve", "Approve expense claims", "erp"),
    ("erp.timesheet.write", "Log time", "erp"),
    ("erp.timesheet.approve", "Approve timesheets", "erp"),
    ("erp.stock.write", "Post stock movements", "erp"),
    # ---- marketplace
    ("commerce.read", "View orders and licences", "commerce"),
    ("commerce.licence.write", "Revoke licences", "commerce"),
    ("commerce.review.moderate", "Moderate plan reviews", "commerce"),
    ("commerce.tier.write", "Edit licence tiers and pricing", "commerce"),
    ("commerce.plan.write", "Attach drawing files to plans", "commerce"),
    # ---- automation
    ("automation.read", "View workflows and runs", "automation"),
    ("automation.write", "Create and edit workflows", "automation"),
    ("automation.run", "Trigger, retry and cancel runs", "automation"),
    ("automation.webhook.write", "Register outbound webhooks", "automation"),
]

# Roles are defined with wildcards where a role genuinely owns a whole module,
# so adding a permission to that module does not silently leave the role short.
ROLES: dict[str, dict] = {
    "administrator": {
        "label": "Administrator",
        "description": "Full access to every module.",
        "permissions": ["*"],
        "is_system": True,
    },
    "editor": {
        "label": "Content Editor",
        "description": "Writes and publishes everything on the public site.",
        "permissions": [
            "dashboard.read",
            "cms.read",
            "cms.write",
            "cms.publish",
            "cms.media.write",
            "commerce.read",
            "commerce.review.moderate",
        ],
        "is_system": True,
    },
    "sales": {
        "label": "Sales",
        "description": "Owns leads and the deal pipeline.",
        "permissions": [
            "dashboard.read",
            "crm.*",
            "cms.read",
            "commerce.read",
            "erp.read",
            "automation.read",
        ],
        "is_system": True,
    },
    "project_manager": {
        "label": "Project Manager",
        "description": "Runs engagements: budgets, BOQ, procurement, site progress.",
        "permissions": [
            "dashboard.read",
            "erp.read",
            "erp.write",
            "erp.po.write",
            "erp.timesheet.write",
            "erp.stock.write",
            "crm.deal.read",
            "crm.task.read",
            "crm.task.write",
            "cms.read",
        ],
        "is_system": True,
    },
    "finance": {
        "label": "Finance",
        "description": "Approves spend and owns billing.",
        "permissions": [
            "dashboard.read",
            "erp.*",
            "commerce.read",
            "crm.deal.read",
            "crm.contact.read",
        ],
        "is_system": True,
    },
    "hr": {
        "label": "People & Hiring",
        "description": "Manages openings and candidates.",
        "permissions": [
            "dashboard.read",
            "crm.application.read",
            "crm.application.write",
            "crm.task.read",
            "crm.task.write",
            "cms.read",
            "cms.write",
        ],
        "is_system": True,
    },
    "viewer": {
        "label": "Read Only",
        "description": "Can see the console but change nothing.",
        "permissions": [
            "dashboard.read",
            "cms.read",
            "crm.lead.read",
            "crm.deal.read",
            "crm.contact.read",
            "crm.task.read",
            "erp.read",
            "commerce.read",
            "automation.read",
        ],
        "is_system": True,
    },
}
