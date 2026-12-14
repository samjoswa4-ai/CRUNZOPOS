from rest_framework import serializers
from apps.integrations.models import SyncLog


class SyncLogSerializer(serializers.ModelSerializer):
    sync_type_display = serializers.CharField(source='get_sync_type_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    synced_by_name = serializers.CharField(source='synced_by.full_name', default='System', read_only=True)

    class Meta:
        model = SyncLog
        fields = [
            'id',
            'sync_type',
            'sync_type_display',
            'status',
            'status_display',
            'rows_synced',
            'target_sheet_id',
            'target_sheet_name',
            'details',
            'error_message',
            'synced_by_name',
            'created_at',
        ]
        read_only_fields = fields
