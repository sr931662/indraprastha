"""Default automation: the workflows the business runs on from day one.

These ship as `is_system` so an administrator can deactivate or copy them but
cannot leave the product in a state where an enquiry silently goes unanswered.

Templating uses `{{path}}` against the run context. There is no expression
evaluation anywhere in this file — conditions are structured data the engine
walks, which is what keeps an admin-authored workflow from becoming code
execution.
"""

from __future__ import annotations

from app.automation.events import Event
from app.models.enums import ActionKind, ConditionOperator, TriggerKind

EMAIL_TEMPLATES: list[dict] = [
    {
        "key": "enquiry_ack",
        "name": "Enquiry acknowledgement",
        "subject": "We have your enquiry — {{payload.reference}}",
        "body": (
            "Dear {{payload.name}},\n\n"
            "Thank you for contacting Indraprastha Engineers & Architects. "
            "Your enquiry has been logged as {{payload.reference}} and a member "
            "of the studio will be in touch within one working day.\n\n"
            "For reference, this is what you told us:\n\n"
            "{{payload.message}}\n\n"
            "Warm regards,\nIndraprastha Engineers & Architects"
        ),
        "variables": ["payload.name", "payload.reference", "payload.message"],
    },
    {
        "key": "lead_assigned",
        "name": "Lead assigned to you",
        "subject": "New lead {{payload.reference}} — {{payload.name}}",
        "body": (
            "A new enquiry has been assigned to you.\n\n"
            "Reference: {{payload.reference}}\n"
            "Name: {{payload.name}}\n"
            "Email: {{payload.email}}\n"
            "Phone: {{payload.phone}}\n"
            "Type: {{payload.enquiry_type}}\n"
            "Score: {{payload.score}}\n\n"
            "First response is due within the SLA for this enquiry type."
        ),
        "variables": ["payload.reference", "payload.name", "payload.email"],
    },
    {
        "key": "licence_issued",
        "name": "Floor-plan licence issued",
        "subject": "Your licence for {{payload.plan_name}}",
        "body": (
            "Dear {{payload.name}},\n\n"
            "Your {{payload.tier}} licence for {{payload.plan_name}} is active.\n\n"
            "Licence code: {{payload.licence_code}}\n\n"
            "Keep this code — it is what unlocks the full drawing set and your "
            "downloads. Download links are single-use and expire quickly by "
            "design; request a fresh one from the plan page whenever you need it.\n\n"
            "Indraprastha Engineers & Architects"
        ),
        "variables": ["payload.name", "payload.plan_name", "payload.licence_code"],
    },
    {
        "key": "application_ack",
        "name": "Application received",
        "subject": "Your application for {{payload.role}}",
        "body": (
            "Dear {{payload.name}},\n\n"
            "Thank you for applying for {{payload.role}}. Your application "
            "reference is {{payload.reference}}. We review every application and "
            "will come back to you either way.\n\n"
            "Indraprastha Engineers & Architects"
        ),
        "variables": ["payload.name", "payload.role", "payload.reference"],
    },
    {
        "key": "invoice_issued",
        "name": "Invoice issued",
        "subject": "Invoice {{payload.number}} from Indraprastha Engineers",
        "body": (
            "Invoice {{payload.number}} for {{payload.total}} is attached to your "
            "account and due on {{payload.due_date}}.\n\n"
            "Indraprastha Engineers & Architects"
        ),
        "variables": ["payload.number", "payload.total", "payload.due_date"],
    },
    {
        "key": "invoice_reminder",
        "name": "Invoice overdue reminder",
        "subject": "Reminder: invoice {{payload.number}} is overdue",
        "body": (
            "Our records show invoice {{payload.number}} for {{payload.total}} "
            "became due on {{payload.due_date}} and is still outstanding.\n\n"
            "If payment is already on its way, please ignore this note.\n\n"
            "Indraprastha Engineers & Architects"
        ),
        "variables": ["payload.number", "payload.total", "payload.due_date"],
    },
]


WORKFLOWS: list[dict] = [
    {
        "key": "enquiry.acknowledge",
        "name": "Acknowledge every enquiry",
        "description": (
            "Emails the enquirer immediately and opens a first-contact task. "
            "The acknowledgement is what stops a visitor from submitting the "
            "same form three times."
        ),
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.LEAD_CREATED,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.SEND_EMAIL,
                "name": "Acknowledgement email",
                "config": {
                    "to": "{{payload.email}}",
                    "template_key": "enquiry_ack",
                },
            },
            {
                "kind": ActionKind.CREATE_TASK,
                "name": "First contact",
                "config": {
                    "title": "Call {{payload.name}} about {{payload.enquiry_type}}",
                    "description": "Enquiry {{payload.reference}} — {{payload.message}}",
                    "priority": "high",
                    "due_in_hours": 4,
                    "entity_type": "lead",
                    "entity_id": "{{entity_id}}",
                },
            },
        ],
    },
    {
        "key": "lead.hot.notify",
        "name": "Escalate high-scoring leads",
        "description": (
            "A lead scoring 70 or above gets a notification rather than waiting "
            "for someone to open the list."
        ),
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.LEAD_CREATED,
        "conditions": [
            {"field": "payload.score", "operator": ConditionOperator.GTE, "value": 70}
        ],
        "actions": [
            {
                "kind": ActionKind.NOTIFY_USER,
                "name": "Notify sales",
                "config": {
                    "role": "sales",
                    "title": "High-value enquiry: {{payload.name}}",
                    "body": "{{payload.enquiry_type}} · score {{payload.score}} · {{payload.budget_band}}",
                    "level": "warning",
                    "link": "/admin/leads",
                },
            }
        ],
    },
    {
        "key": "lead.sla.breach",
        "name": "Flag a missed first response",
        "description": "Raises a notification when a lead passes its response deadline unanswered.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.LEAD_SLA_BREACHED,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.NOTIFY_USER,
                "name": "Notify sales lead",
                "config": {
                    "role": "sales",
                    "title": "SLA breached on {{payload.reference}}",
                    "body": "{{payload.name}} has not had a first response.",
                    "level": "error",
                    "link": "/admin/leads?overdue=true",
                },
            }
        ],
    },
    {
        "key": "lead.qualified.followup",
        "name": "Schedule a follow-up on qualification",
        "description": "Waits two days after qualification, then opens a proposal task.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.LEAD_QUALIFIED,
        "conditions": [],
        "actions": [
            {"kind": ActionKind.WAIT, "name": "Two days", "config": {"hours": 48}},
            {
                "kind": ActionKind.CREATE_TASK,
                "name": "Send proposal",
                "config": {
                    "title": "Send proposal to {{payload.name}}",
                    "priority": "high",
                    "due_in_hours": 24,
                    "entity_type": "lead",
                    "entity_id": "{{entity_id}}",
                },
            },
        ],
    },
    {
        "key": "deal.won.handover",
        "name": "Hand a won deal to delivery",
        "description": "Opens the engagement-setup task the moment a deal is marked won.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.DEAL_WON,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.CREATE_TASK,
                "name": "Open the engagement",
                "config": {
                    "title": "Set up engagement for {{payload.title}}",
                    "description": "Create the engagement, budget lines and BOQ for {{payload.reference}}.",
                    "priority": "high",
                    "due_in_hours": 48,
                    "entity_type": "deal",
                    "entity_id": "{{entity_id}}",
                },
            },
            {
                "kind": ActionKind.NOTIFY_USER,
                "name": "Tell the studio",
                "config": {
                    "role": "project_manager",
                    "title": "Won: {{payload.title}}",
                    "body": "Value {{payload.value}}. Delivery can begin.",
                    "level": "success",
                },
            },
        ],
    },
    {
        "key": "deal.stale.nudge",
        "name": "Nudge stale deals",
        "description": "A deal that has sat in one stage past its stale threshold gets a task.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.DEAL_STALE,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.CREATE_TASK,
                "name": "Chase",
                "config": {
                    "title": "Chase {{payload.title}} — no movement in {{payload.days}} days",
                    "priority": "normal",
                    "due_in_hours": 24,
                    "entity_type": "deal",
                    "entity_id": "{{entity_id}}",
                },
            }
        ],
    },
    {
        "key": "licence.deliver",
        "name": "Deliver a purchased licence",
        "description": "Emails the licence code as soon as payment is confirmed.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.LICENCE_ISSUED,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.SEND_EMAIL,
                "name": "Licence email",
                "config": {"to": "{{payload.email}}", "template_key": "licence_issued"},
            }
        ],
    },
    {
        "key": "application.acknowledge",
        "name": "Acknowledge a job application",
        "description": "Confirms receipt and queues the application for screening.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.APPLICATION_RECEIVED,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.SEND_EMAIL,
                "name": "Acknowledgement",
                "config": {"to": "{{payload.email}}", "template_key": "application_ack"},
            },
            {
                "kind": ActionKind.CREATE_TASK,
                "name": "Screen candidate",
                "config": {
                    "title": "Screen {{payload.name}} for {{payload.role}}",
                    "priority": "normal",
                    "due_in_hours": 72,
                    "entity_type": "job_application",
                    "entity_id": "{{entity_id}}",
                },
            },
        ],
    },
    {
        "key": "po.approval.request",
        "name": "Request purchase-order approval",
        "description": "Notifies finance when a purchase order is submitted.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.PO_SUBMITTED,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.NOTIFY_USER,
                "name": "Notify finance",
                "config": {
                    "role": "finance",
                    "title": "PO {{payload.number}} needs approval",
                    "body": "{{payload.total}} to {{payload.vendor}}",
                    "level": "info",
                    "link": "/admin/purchase-orders",
                },
            }
        ],
    },
    {
        "key": "budget.threshold.alert",
        "name": "Warn when a budget line is consumed",
        "description": (
            "Fires at 80%, 95% and 100% of a budget line. Forecast, not actual — "
            "by the time actual hits 100% the money is already spent."
        ),
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.BUDGET_THRESHOLD_CROSSED,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.NOTIFY_USER,
                "name": "Notify the project manager",
                "config": {
                    "role": "project_manager",
                    "title": "Budget at {{payload.percent}}% on {{payload.cost_code}}",
                    "body": "Forecast {{payload.forecast}} against a budget of {{payload.budgeted}}.",
                    "level": "warning",
                },
            }
        ],
    },
    {
        "key": "invoice.overdue.remind",
        "name": "Chase an overdue invoice",
        "description": "Emails the client and opens a collections task.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.INVOICE_OVERDUE,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.SEND_EMAIL,
                "name": "Reminder",
                "config": {"to": "{{payload.email}}", "template_key": "invoice_reminder"},
            },
            {
                "kind": ActionKind.CREATE_TASK,
                "name": "Collections follow-up",
                "config": {
                    "title": "Chase invoice {{payload.number}}",
                    "priority": "high",
                    "due_in_hours": 24,
                    "entity_type": "invoice",
                    "entity_id": "{{entity_id}}",
                },
            },
        ],
    },
    {
        "key": "stock.reorder",
        "name": "Raise a reorder task",
        "description": "Opens a task when an item falls to its reorder level.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.STOCK_BELOW_REORDER,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.CREATE_TASK,
                "name": "Reorder",
                "config": {
                    "title": "Reorder {{payload.name}} ({{payload.on_hand}} {{payload.unit}} left)",
                    "priority": "normal",
                    "due_in_hours": 48,
                    "entity_type": "inventory_item",
                    "entity_id": "{{entity_id}}",
                },
            }
        ],
    },
    {
        "key": "review.moderate",
        "name": "Queue a review for moderation",
        "description": "A new plan review notifies an editor rather than publishing itself.",
        "trigger_kind": TriggerKind.EVENT,
        "trigger_event": Event.REVIEW_SUBMITTED,
        "conditions": [],
        "actions": [
            {
                "kind": ActionKind.NOTIFY_USER,
                "name": "Notify editors",
                "config": {
                    "role": "editor",
                    "title": "Review awaiting moderation",
                    "body": "{{payload.author}} rated {{payload.plan_slug}} {{payload.rating}}/5.",
                    "level": "info",
                    "link": "/admin/reviews",
                },
            }
        ],
    },
]
