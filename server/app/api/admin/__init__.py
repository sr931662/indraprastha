"""Admin API — every route requires authentication and a permission.

Mounted under `/api/admin`. Nothing here is reachable without a bearer token or
an API key; the permission each route needs is declared on the route itself.
"""

from fastapi import APIRouter

from app.api.admin import auth, automation, cms, commerce, crm, dashboard, erp, overview

router = APIRouter()
router.include_router(auth.router)
router.include_router(dashboard.router)
router.include_router(overview.router)
router.include_router(cms.router)
router.include_router(crm.router)
router.include_router(erp.router)
router.include_router(commerce.router)
router.include_router(automation.router)

__all__ = ["router"]
