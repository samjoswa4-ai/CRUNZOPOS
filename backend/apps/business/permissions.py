from rest_framework import permissions


class IsAdminRole(permissions.BasePermission):
    """
    Allows access only to users with the ADMIN role or superuser status.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and
            request.user.is_authenticated and
            getattr(request.user, 'is_admin', False)
        )


class IsAdminOrReadOnly(permissions.BasePermission):
    """
    Allows read permissions to any authenticated user (Staff or Admin),
    but restricts write permissions (POST, PUT, PATCH, DELETE) to Admins only.
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return getattr(request.user, 'is_admin', False)
