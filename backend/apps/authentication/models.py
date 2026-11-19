from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class CustomUserManager(BaseUserManager):
    """
    Custom user manager where email is the unique identifier
    for authentication instead of usernames.
    """

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('The Email field must be set')
        email = self.normalize_email(email)
        extra_fields.setdefault('is_active', True)
        extra_fields.setdefault('role', CustomUser.Role.STAFF)
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)
        extra_fields.setdefault('role', CustomUser.Role.ADMIN)

        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')

        return self.create_user(email, password, **extra_fields)


class CustomUser(AbstractBaseUser, PermissionsMixin):
    """
    Custom User model for CRUNZO Business Management App.
    Supports email-based authentication and role-based permissions (ADMIN / STAFF).
    """

    class Role(models.TextChoices):
        ADMIN = 'ADMIN', 'Admin (Owner/Manager)'
        STAFF = 'STAFF', 'Staff (Cashier/Counter)'

    email = models.EmailField(
        unique=True,
        max_length=255,
        verbose_name='Email Address',
        help_text='Unique email used for login'
    )
    full_name = models.CharField(
        max_length=255,
        blank=True,
        verbose_name='Full Name'
    )
    role = models.CharField(
        max_length=10,
        choices=Role.choices,
        default=Role.STAFF,
        verbose_name='Role',
        help_text='Designates staff access level (Admin or Staff)'
    )
    is_active = models.BooleanField(
        default=True,
        verbose_name='Active',
        help_text='Designates whether this user account is active'
    )
    is_staff = models.BooleanField(
        default=False,
        verbose_name='Staff Status',
        help_text='Designates whether the user can log into the Django admin site'
    )
    date_joined = models.DateTimeField(
        default=timezone.now,
        verbose_name='Date Joined'
    )

    objects = CustomUserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name']

    class Meta:
        verbose_name = 'User'
        verbose_name_plural = 'Users'
        ordering = ['-date_joined']

    def __str__(self):
        return f"{self.email} ({self.get_role_display()})"

    @property
    def is_admin(self):
        """Returns True if the user has an Admin role or is a superuser."""
        return self.role == self.Role.ADMIN or self.is_superuser

    @property
    def is_staff_member(self):
        """Returns True if the user has the Staff role."""
        return self.role == self.Role.STAFF
