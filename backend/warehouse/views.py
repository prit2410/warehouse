from django.contrib.auth import authenticate, get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Location, Pallet, Shuttle, OccupancySnapshot, UserProfile
from .permissions import IsAdminRole, IsTechnicianOrAdmin, IsAuditorOrAdmin, get_user_role
from .serializers import (
    UserSerializer, LocationMapSerializer, PalletSerializer, LoadPalletSerializer,
    ShuttleSerializer, OccupancySnapshotSerializer,
)

User = get_user_model()


class HealthCheckView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"status": "ok", "timestamp": timezone.now().isoformat()})


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        username = request.data.get("username", "").strip()
        password = request.data.get("password", "")
        user = authenticate(username=username, password=password)
        if not user or not user.is_active:
            return Response({"detail": "Invalid credentials or inactive account."}, status=status.HTTP_401_UNAUTHORIZED)
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key, "user": {"id": user.id, "username": user.username, "role": get_user_role(user), "is_active": user.is_active}})


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.auth:
            request.auth.delete()
        return Response({"detail": "Logged out successfully."})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({"id": user.id, "username": user.username, "role": get_user_role(user), "is_active": user.is_active})


class WarehouseMapView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        locations = list(Location.objects.all())
        active_pallets = Pallet.objects.filter(status=Pallet.Status.IN_STORAGE).select_related("location")
        pallet_by_loc_id = {p.location_id: p for p in active_pallets}
        for loc in locations:
            loc.active_pallet = pallet_by_loc_id.get(loc.id)
        shuttle = Shuttle.objects.first()
        occupied_count = len(pallet_by_loc_id)
        free_count = max(0, 24 - occupied_count)
        return Response({
            "locations": LocationMapSerializer(locations, many=True).data,
            "shuttle": ShuttleSerializer(shuttle).data if shuttle else None,
            "summary": {"total_storage": 24, "occupied_count": occupied_count, "free_count": free_count},
            "server_time": timezone.now().isoformat(),
        })


class LoadPalletView(APIView):
    permission_classes = [IsAuthenticated, IsTechnicianOrAdmin]

    def post(self, request):
        serializer = LoadPalletSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        with transaction.atomic():
            try:
                location = Location.objects.select_for_update().get(code=data["destination_location"])
            except Location.DoesNotExist:
                return Response({"detail": f"Location {data['destination_location']} does not exist."}, status=status.HTTP_400_BAD_REQUEST)
            if location.kind == Location.Kind.TRANSFER or location.code == "A1":
                return Response({"detail": "Transfer point A1 cannot be used as a storage destination."}, status=status.HTTP_400_BAD_REQUEST)
            already_occupied = Pallet.objects.select_for_update().filter(location=location, status=Pallet.Status.IN_STORAGE).exists()
            if already_occupied:
                return Response({"detail": f"Slot {location.code} is already occupied."}, status=status.HTTP_409_CONFLICT)
            duplicate_pallet = Pallet.objects.filter(pallet_number=data["pallet_number"], status=Pallet.Status.IN_STORAGE).exists()
            if duplicate_pallet:
                return Response({"detail": f"Pallet {data['pallet_number']} is already in storage."}, status=status.HTTP_409_CONFLICT)
            pallet = Pallet.objects.create(
                pallet_number=data["pallet_number"], barcode=data["barcode"], item_name=data["item_name"],
                quantity=data["quantity"], location=location, status=Pallet.Status.IN_STORAGE,
            )
            shuttle = Shuttle.objects.select_for_update().first()
            if shuttle:
                shuttle.status = Shuttle.Status.IDLE
                shuttle.battery_percentage = max(15, shuttle.battery_percentage - 1)
                shuttle.save()
        return Response({"detail": f"Loaded pallet {pallet.pallet_number} via A1 into {location.code}.", "pallet": PalletSerializer(pallet).data}, status=status.HTTP_201_CREATED)


class UnloadPalletView(APIView):
    permission_classes = [IsAuthenticated, IsTechnicianOrAdmin]

    def post(self, request, code):
        slot_code = code.strip().upper()
        if slot_code == "A1":
            return Response({"detail": "A1 is the transfer point and holds no stored pallet."}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            try:
                location = Location.objects.select_for_update().get(code=slot_code)
            except Location.DoesNotExist:
                return Response({"detail": f"Location {slot_code} does not exist."}, status=status.HTTP_404_NOT_FOUND)
            pallet = Pallet.objects.select_for_update().filter(location=location, status=Pallet.Status.IN_STORAGE).first()
            if not pallet:
                return Response({"detail": f"Slot {slot_code} is already empty."}, status=status.HTTP_409_CONFLICT)
            pallet.status = Pallet.Status.UNLOADED
            pallet.location = None
            pallet.unloaded_at = timezone.now()
            pallet.save()
            shuttle = Shuttle.objects.select_for_update().first()
            if shuttle:
                shuttle.status = Shuttle.Status.IDLE
                shuttle.battery_percentage = max(15, shuttle.battery_percentage - 1)
                shuttle.save()
        return Response({"detail": f"Unloaded pallet {pallet.pallet_number} from {slot_code} via A1.", "pallet": PalletSerializer(pallet).data})


class ShuttleStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        shuttle = Shuttle.objects.first()
        if not shuttle:
            return Response({"detail": "No shuttle configured."}, status=404)
        return Response(ShuttleSerializer(shuttle).data)


class AuditorDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsAuditorOrAdmin]

    def get(self, request):
        active_pallets = Pallet.objects.filter(status=Pallet.Status.IN_STORAGE).select_related("location").order_by("location__code")
        occupied_count = active_pallets.count()
        free_count = max(0, 24 - occupied_count)
        snapshots = OccupancySnapshot.objects.all().order_by("date")[:7]
        return Response({
            "current": {"total_storage": 24, "occupied_count": occupied_count, "free_count": free_count, "utilization_pct": round((occupied_count / 24) * 100, 1)},
            "history_7d": OccupancySnapshotSerializer(snapshots, many=True).data,
            "metric_definition": "Daily snapshots record end-of-day occupied vs. free counts across the 24 storage slots (excluding transfer point A1). Live counts reflect real-time in_storage pallets.",
            "active_pallets": PalletSerializer(active_pallets, many=True).data,
        })


class AdminUserViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsAdminRole]
    serializer_class = UserSerializer
    queryset = User.objects.all().select_related("profile").order_by("id")

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.id == request.user.id:
            return Response({"detail": "You cannot delete your own admin account."}, status=status.HTTP_400_BAD_REQUEST)
        Token.objects.filter(user=instance).delete()
        instance.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
