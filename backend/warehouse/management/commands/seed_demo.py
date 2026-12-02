import os
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone
from warehouse.models import Location, Pallet, Shuttle, OccupancySnapshot, UserProfile

User = get_user_model()


class Command(BaseCommand):
    help = "Idempotently seed warehouse demo data and evaluation users."

    def handle(self, *args, **options):
        for row in ["A", "B", "C", "D", "E"]:
            for col in range(1, 6):
                code = f"{row}{col}"
                kind = Location.Kind.TRANSFER if code == "A1" else Location.Kind.STORAGE
                Location.objects.update_or_create(code=code, defaults={"row_label": row, "col_number": col, "kind": kind})

        Shuttle.objects.get_or_create(identifier="SH-01", defaults={"status": Shuttle.Status.IDLE, "battery_percentage": 92})

        sample_pallets = [
            ("PLT-1001", "BC-88401", "Servo Motors (Box)", 24, "A2"),
            ("PLT-1002", "BC-88402", "Optical Sensors", 50, "B3"),
            ("PLT-1003", "BC-88403", "Aluminum Extrusions", 15, "C1"),
            ("PLT-1004", "BC-88404", "PLC Controller Units", 12, "D4"),
            ("PLT-1005", "BC-88405", "LiFePO4 Battery Packs", 8, "E2"),
            ("PLT-1006", "BC-88406", "Conveyor Rollers", 40, "E5"),
        ]
        if not Pallet.objects.filter(status=Pallet.Status.IN_STORAGE).exists():
            for pallet_number, barcode, item_name, quantity, location_code in sample_pallets:
                location = Location.objects.get(code=location_code)
                Pallet.objects.get_or_create(
                    pallet_number=pallet_number,
                    status=Pallet.Status.IN_STORAGE,
                    defaults={"barcode": barcode, "item_name": item_name, "quantity": quantity, "location": location},
                )

        today = timezone.localdate()
        historical_occupied = [10, 12, 9, 14, 11, 8, 6]
        for idx, occupied in enumerate(historical_occupied):
            day = today - timedelta(days=(6 - idx))
            OccupancySnapshot.objects.update_or_create(date=day, defaults={"occupied_count": occupied, "free_count": 24 - occupied})

        accounts = [
            (os.environ.get("EVAL_ADMIN_USERNAME", "demo_admin"), os.environ.get("EVAL_ADMIN_PASSWORD"), UserProfile.Role.ADMIN, True),
            (os.environ.get("EVAL_AUDITOR_USERNAME", "demo_auditor"), os.environ.get("EVAL_AUDITOR_PASSWORD"), UserProfile.Role.AUDITOR, False),
            (os.environ.get("EVAL_TECHNICIAN_USERNAME", "demo_technician"), os.environ.get("EVAL_TECHNICIAN_PASSWORD"), UserProfile.Role.TECHNICIAN, False),
        ]
        for username, password, role, is_staff in accounts:
            if not username or not password:
                self.stdout.write(self.style.WARNING(f"Skipping user {username or role}: password env var not provided"))
                continue
            user, _ = User.objects.get_or_create(username=username, defaults={"is_staff": is_staff, "is_superuser": is_staff, "is_active": True})
            user.is_staff = is_staff
            user.is_superuser = is_staff
            user.is_active = True
            user.set_password(password)
            user.save()
            UserProfile.objects.update_or_create(user=user, defaults={"role": role})

        self.stdout.write(self.style.SUCCESS("Seeded ASRS demo data successfully."))
