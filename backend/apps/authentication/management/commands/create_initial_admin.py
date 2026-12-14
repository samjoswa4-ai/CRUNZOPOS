import os
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Q

User = get_user_model()


class Command(BaseCommand):
    """Idempotently bootstrap the first production Admin user from environment variables."""

    help = 'Creates the first Admin user from ADMIN_EMAIL and ADMIN_PASSWORD env vars if no Admin exists.'

    def handle(self, *args, **options):
        raw_email = (os.getenv('ADMIN_EMAIL') or '').strip()
        raw_password = os.getenv('ADMIN_PASSWORD') or ''
        full_name = (os.getenv('ADMIN_FULL_NAME') or 'CRUNZO Admin').strip() or 'CRUNZO Admin'

        if not raw_email or not raw_password:
            self.stdout.write(
                'ADMIN_EMAIL and/or ADMIN_PASSWORD not set; skipping initial Admin creation.'
            )
            return

        admin_email = User.objects.normalize_email(raw_email)
        try:
            validate_email(admin_email)
        except ValidationError as exc:
            raise CommandError(f'Invalid ADMIN_EMAIL value: {exc.messages[0]}') from exc

        if User.objects.filter(Q(role=User.Role.ADMIN) | Q(is_superuser=True)).exists():
            self.stdout.write(
                'Initial Admin account already exists. Skipping without modifying existing users.'
            )
            return

        if User.objects.filter(email__iexact=admin_email).exists():
            self.stdout.write(
                self.style.WARNING(
                    'A user with ADMIN_EMAIL already exists. Skipping without modifying existing users.'
                )
            )
            return

        candidate_user = User(email=admin_email, full_name=full_name, role=User.Role.ADMIN)
        try:
            validate_password(raw_password, user=candidate_user)
        except ValidationError as exc:
            raise CommandError(
                'ADMIN_PASSWORD failed password validation: ' + '; '.join(exc.messages)
            ) from exc

        try:
            with transaction.atomic():
                if User.objects.filter(Q(role=User.Role.ADMIN) | Q(is_superuser=True)).exists():
                    self.stdout.write(
                        'Initial Admin account already exists. Skipping without modifying existing users.'
                    )
                    return

                User.objects.create_superuser(
                    email=admin_email,
                    password=raw_password,
                    full_name=full_name,
                    role=User.Role.ADMIN,
                )
        except IntegrityError:
            self.stdout.write(
                'Initial Admin account already exists. Skipping without modifying existing users.'
            )
            return

        self.stdout.write(self.style.SUCCESS(f'Created initial Admin account: {admin_email}'))
