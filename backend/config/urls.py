from django.contrib import admin
from django.urls import path, include
from warehouse.views import HealthCheckView

urlpatterns = [
    path("", HealthCheckView.as_view(), name="root-health"),
    path("health/", HealthCheckView.as_view(), name="health"),
    path("admin/", admin.site.urls),
    path("api/", include("warehouse.urls")),
]
