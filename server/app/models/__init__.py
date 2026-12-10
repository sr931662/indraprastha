"""Model registry.

Importing this package registers every mapper, which Alembic autogenerate and
`create_all` both rely on.
"""

from app.models.auth import (  # noqa: F401
    ApiKey,
    AuditLog,
    Permission,
    RefreshToken,
    Role,
    User,
)
from app.models.automation import (  # noqa: F401
    EmailTemplate,
    EventLog,
    Notification,
    OutboundMessage,
    WebhookEndpoint,
    Workflow,
    WorkflowAction,
    WorkflowRun,
    WorkflowRunStep,
)
from app.models.catalog import (  # noqa: F401
    BlogPost,
    Credential,
    FloorPlan,
    JobOpening,
    Milestone,
    Office,
    PlanFile,
    Project,
    Service,
    TeamMember,
    Testimonial,
    TurnkeyProject,
)
from app.models.cms import (  # noqa: F401
    ContentRevision,
    MediaAsset,
    Menu,
    MenuItem,
    Page,
    PublishableMixin,
    Redirect,
    SeoMeta,
    SiteSetting,
    Tag,
)
from app.models.commerce import (  # noqa: F401
    DownloadGrant,
    Licence,
    LicenceTierConfig,
    Order,
    PlanReview,
)
from app.models.crm import (  # noqa: F401
    Activity,
    Company,
    Contact,
    Deal,
    JobApplication,
    Lead,
    LeadDocument,
    NewsletterSubscriber,
    Pipeline,
    PipelineStage,
    Task,
)
from app.models.erp import (  # noqa: F401
    BoqItem,
    BudgetLine,
    CostCode,
    Engagement,
    Expense,
    InventoryItem,
    Invoice,
    InvoiceLine,
    Payment,
    PurchaseOrder,
    PurchaseOrderLine,
    StockMovement,
    Timesheet,
    Vendor,
)

__all__ = [name for name in dir() if name[0].isupper()]
