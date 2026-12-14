from django.db import models
from django.conf import settings


class SyncLog(models.Model):
    class SyncType(models.TextChoices):
        SALES_SUMMARY = 'SALES_SUMMARY', 'Daily Sales & P&L Summary'
        EXPENSES = 'EXPENSES', 'Operational Expense Ledger'
        MENU_CATALOG = 'MENU_CATALOG', 'Menu Items Catalog'
        ALL = 'ALL', 'Complete Sync (Sales, Expenses & Menu)'

    class SyncStatus(models.TextChoices):
        SUCCESS = 'SUCCESS', 'Synced to Google Sheets'
        SIMULATED = 'SIMULATED', 'Simulated (Offline / Development Mode)'
        FAILED = 'FAILED', 'Sync Failed'

    sync_type = models.CharField(
        max_length=30,
        choices=SyncType.choices,
        default=SyncType.ALL,
        help_text="Target dataset synchronized"
    )
    status = models.CharField(
        max_length=20,
        choices=SyncStatus.choices,
        default=SyncStatus.SUCCESS
    )
    rows_synced = models.PositiveIntegerField(
        default=0,
        help_text="Number of data rows exported to spreadsheet"
    )
    target_sheet_id = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        help_text="Google Spreadsheet ID if connected"
    )
    target_sheet_name = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        help_text="Title of the spreadsheet or worksheet"
    )
    details = models.TextField(
        blank=True,
        null=True,
        help_text="Metadata or summary description of sync execution"
    )
    error_message = models.TextField(
        blank=True,
        null=True,
        help_text="Error traceback if sync failed"
    )
    synced_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='sync_logs'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['sync_type']),
            models.Index(fields=['status']),
            models.Index(fields=['created_at']),
        ]

    def __str__(self):
        return f"{self.get_sync_type_display()} - {self.status} ({self.created_at.strftime('%Y-%m-%d %H:%M')})"
