from django.contrib import admin
from .models import Location, Pallet, Shuttle, OccupancySnapshot, UserProfile

admin.site.register(Location)
admin.site.register(Pallet)
admin.site.register(Shuttle)
admin.site.register(OccupancySnapshot)
admin.site.register(UserProfile)
