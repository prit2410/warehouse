from rest_framework.permissions import BasePermission
from .models import UserProfile


def get_user_role(user) -> str:
    if not user or not user.is_authenticated:
        return ""
    if hasattr(user, "profile"):
        return user.profile.role
    if user.is_superuser:
        return UserProfile.Role.ADMIN
    return ""


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return get_user_role(request.user) == UserProfile.Role.ADMIN


class IsTechnicianOrAdmin(BasePermission):
    def has_permission(self, request, view):
        return get_user_role(request.user) in (UserProfile.Role.TECHNICIAN, UserProfile.Role.ADMIN)


class IsAuditorOrAdmin(BasePermission):
    def has_permission(self, request, view):
        return get_user_role(request.user) in (UserProfile.Role.AUDITOR, UserProfile.Role.ADMIN)
