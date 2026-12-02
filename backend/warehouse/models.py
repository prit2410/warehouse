from django.conf import settings
from django.db import models
from django.core.exceptions import ValidationError


class UserProfile(models.Model):
    class Role(models.TextChoices):
        ADMIN = "ADMIN", "Admin"
        AUDITOR = "AUDITOR", "Auditor"
        TECHNICIAN = "TECHNICIAN", "Technician"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.TECHNICIAN)

    def __str__(self):
        return f"{self.user.username} ({self.role})"


class Location(models.Model):
    class Kind(models.TextChoices):
        TRANSFER = "transfer", "Transfer Point"
        STORAGE = "storage", "Storage Slot"

    code = models.CharField(max_length=4, unique=True)
    row_label = models.CharField(max_length=1)
    col_number = models.PositiveSmallIntegerField()
    kind = models.CharField(max_length=16, choices=Kind.choices, default=Kind.STORAGE)

    class Meta:
        ordering = ["row_label", "col_number"]

    def __str__(self):
        return f"{self.code} ({self.kind})"


class Pallet(models.Model):
    class Status(models.TextChoices):
        IN_STORAGE = "in_storage", "In Storage"
        UNLOADED = "unloaded", "Unloaded"

    pallet_number = models.CharField(max_length=64)
    barcode = models.CharField(max_length=64)
    item_name = models.CharField(max_length=128)
    quantity = models.PositiveIntegerField()
    location = models.ForeignKey(Location, on_delete=models.PROTECT, null=True, blank=True, related_name="pallets")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.IN_STORAGE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    unloaded_at = models.DateTimeField(null=True, blank=True)

    def clean(self):
        if self.quantity is None or self.quantity <= 0:
            raise ValidationError("Quantity must be greater than zero.")
        if self.status == self.Status.IN_STORAGE:
            if not self.location:
                raise ValidationError("In-storage pallets must have a location.")
            if self.location.kind == Location.Kind.TRANSFER or self.location.code == "A1":
                raise ValidationError("Cannot store a pallet in transfer point A1.")

    def __str__(self):
        return f"{self.pallet_number} - {self.item_name} ({self.status})"


class Shuttle(models.Model):
    class Status(models.TextChoices):
        IDLE = "IDLE", "Idle"
        MOVING = "MOVING", "Moving"
        CHARGING = "CHARGING", "Charging"
        MAINTENANCE = "MAINTENANCE", "Maintenance"

    identifier = models.CharField(max_length=32, unique=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.IDLE)
    battery_percentage = models.PositiveSmallIntegerField(default=100)
    last_updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.identifier} ({self.status}, {self.battery_percentage}%)"


class OccupancySnapshot(models.Model):
    date = models.DateField(unique=True)
    occupied_count = models.PositiveSmallIntegerField()
    free_count = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["date"]

    def __str__(self):
        return f"{self.date}: {self.occupied_count}/24 occupied"
