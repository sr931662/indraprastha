"""Public API — everything the marketing site can reach without a login.

Route order matters: literal paths are declared before parameterised ones so
`/floor-plans/tiers` is never swallowed by `/floor-plans/{slug}`.
"""

from fastapi import APIRouter

from app.api.public import catalog, forms, marketplace, site

router = APIRouter()
router.include_router(marketplace.router)
router.include_router(catalog.router)
router.include_router(forms.router)
router.include_router(site.router)

__all__ = ["router"]
