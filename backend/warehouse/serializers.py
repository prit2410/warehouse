from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import UserProfile, Location, Pallet, Shuttle, OccupancySnapshot

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    role = serializers.ChoiceField(choices=UserProfile.Role.choices, source="profile.role")
    password = serializers.CharField(write_only=True, required=False, min_length=4)

    class Meta:
        model = User
        fields = ["id", "username", "role", "is_active", "password"]

    def create(self, validated_data):
        profile_data = validated_data.pop("profile", {})
        role = profile_data.get("role", UserProfile.Role.TECHNICIAN)
        password = validated_data.pop("password", None)
        if not password:
            raise serializers.ValidationError({"password": "Password is required."})
        user = User.objects.create_user(
            username=validated_data["username"],
            password=password,
            is_active=validated_data.get("is_active", True),
        )
        UserProfile.objects.update_or_create(user=user, defaults={"role": role})
        return user

    def update(self, instance, validated_data):
        profile_data = validated_data.pop("profile", None)
        password = validated_data.pop("password", None)
        if "username" in validated_data:
            instance.username = validated_data["username"]
        if "is_active" in validated_data:
            instance.is_active = validated_data["is_active"]
        if password:
            instance.set_password(password)
        instance.save()
        if profile_data and "role" in profile_data:
            UserProfile.objects.update_or_create(user=instance, defaults={"role": profile_data["role"]})
        return instance


class PalletSerializer(serializers.ModelSerializer):
    location_code = serializers.CharField(source="location.code", read_only=True)

    class Meta:
        model = Pallet
        fields = ["id", "pallet_number", "barcode", "item_name", "quantity", "location_code", "status", "created_at", "updated_at", "unloaded_at"]


class LocationMapSerializer(serializers.ModelSerializer):
    occupied = serializers.SerializerMethodField()
    pallet = serializers.SerializerMethodField()

    class Meta:
        model = Location
        fields = ["id", "code", "row_label", "col_number", "kind", "occupied", "pallet"]

    def get_occupied(self, obj):
        if obj.kind == Location.Kind.TRANSFER:
            return False
        return obj.active_pallet is not None

    def get_pallet(self, obj):
        if obj.kind == Location.Kind.TRANSFER or obj.active_pallet is None:
            return None
        return PalletSerializer(obj.active_pallet).data


class LoadPalletSerializer(serializers.Serializer):
    pallet_number = serializers.CharField(max_length=64, trim_whitespace=True)
    barcode = serializers.CharField(max_length=64, trim_whitespace=True)
    item_name = serializers.CharField(max_length=128, trim_whitespace=True)
    quantity = serializers.IntegerField(min_value=1)
    destination_location = serializers.CharField(max_length=4, trim_whitespace=True)

    def validate_pallet_number(self, value):
        if not value.strip():
            raise serializers.ValidationError("Pallet number cannot be blank.")
        return value.strip()

    def validate_barcode(self, value):
        if not value.strip():
            raise serializers.ValidationError("Barcode cannot be blank.")
        return value.strip()

    def validate_item_name(self, value):
        if not value.strip():
            raise serializers.ValidationError("Item name cannot be blank.")
        return value.strip()

    def validate_destination_location(self, value):
        code = value.strip().upper()
        if code == "A1":
            raise serializers.ValidationError("A1 is the transfer point and cannot store pallets.")
        return code


class ShuttleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shuttle
        fields = ["id", "identifier", "status", "battery_percentage", "last_updated"]


class OccupancySnapshotSerializer(serializers.ModelSerializer):
    class Meta:
        model = OccupancySnapshot
        fields = ["date", "occupied_count", "free_count"]
