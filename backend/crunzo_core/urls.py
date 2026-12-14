from django.contrib import admin
from django.urls import path, include
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    """
    Public health check endpoint for verifying API availability and configuration.
    """
    return Response({
        "status": "ok",
        "service": "CRUNZO Business API",
        "database_configured": "PostgreSQL",
        "phase": "Phase 6 - Production Ready & Handover",
        "version": "1.0.0"
    })

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health_check, name='health-check'),
    path('api/auth/', include('apps.authentication.urls')),
    path('api/', include('apps.business.urls')),
    path('api/', include('apps.integrations.urls')),
]
