from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

User = get_user_model()


class Command(BaseCommand):
    help = 'Seeds initial Admin and Staff users for local CRUNZO testing'

    def handle(self, *args, **options):
        # Seed Admin user
        admin, admin_created = User.objects.get_or_create(
            email='admin@crunzo.com',
            defaults={
                'full_name': 'CRUNZO Admin',
                'role': User.Role.ADMIN,
                'is_staff': True,
                'is_superuser': True,
            }
        )
        if admin_created:
            admin.set_password('Admin@12345')
            admin.save()
            self.stdout.write(self.style.SUCCESS('Successfully seeded Admin: admin@crunzo.com'))
        else:
            self.stdout.write('Admin user already exists.')

        # Seed Staff user
        staff, staff_created = User.objects.get_or_create(
            email='staff@crunzo.com',
            defaults={
                'full_name': 'CRUNZO Staff',
                'role': User.Role.STAFF,
                'is_staff': False,
                'is_superuser': False,
            }
        )
        if staff_created:
            staff.set_password('Staff@12345')
            staff.save()
            self.stdout.write(self.style.SUCCESS('Successfully seeded Staff: staff@crunzo.com'))
        else:
            self.stdout.write('Staff user already exists.')
