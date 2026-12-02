from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations = [
        migrations.CreateModel(
            name="Location",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("code", models.CharField(max_length=4, unique=True)),
                ("row_label", models.CharField(max_length=1)),
                ("col_number", models.PositiveSmallIntegerField()),
                ("kind", models.CharField(choices=[("transfer", "Transfer Point"), ("storage", "Storage Slot")], default="storage", max_length=16)),
            ],
            options={"ordering": ["row_label", "col_number"]},
        ),
        migrations.CreateModel(
            name="OccupancySnapshot",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("date", models.DateField(unique=True)),
                ("occupied_count", models.PositiveSmallIntegerField()),
                ("free_count", models.PositiveSmallIntegerField()),
            ],
            options={"ordering": ["date"]},
        ),
        migrations.CreateModel(
            name="Shuttle",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("identifier", models.CharField(max_length=32, unique=True)),
                ("status", models.CharField(choices=[("IDLE", "Idle"), ("MOVING", "Moving"), ("CHARGING", "Charging"), ("MAINTENANCE", "Maintenance")], default="IDLE", max_length=20)),
                ("battery_percentage", models.PositiveSmallIntegerField(default=100)),
                ("last_updated", models.DateTimeField(auto_now=True)),
            ],
        ),
        migrations.CreateModel(
            name="UserProfile",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("role", models.CharField(choices=[("ADMIN", "Admin"), ("AUDITOR", "Auditor"), ("TECHNICIAN", "Technician")], default="TECHNICIAN", max_length=20)),
                ("user", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="profile", to=settings.AUTH_USER_MODEL)),
            ],
        ),
        migrations.CreateModel(
            name="Pallet",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("pallet_number", models.CharField(max_length=64)),
                ("barcode", models.CharField(max_length=64)),
                ("item_name", models.CharField(max_length=128)),
                ("quantity", models.PositiveIntegerField()),
                ("status", models.CharField(choices=[("in_storage", "In Storage"), ("unloaded", "Unloaded")], default="in_storage", max_length=20)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("unloaded_at", models.DateTimeField(blank=True, null=True)),
                ("location", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="pallets", to="warehouse.location")),
            ],
        ),
    ]
