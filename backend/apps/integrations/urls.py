from django.urls import path
from apps.integrations.views import (
    GoogleSheetsStatusView,
    GoogleSheetsSyncSalesView,
    GoogleSheetsSyncExpensesView,
    GoogleSheetsSyncMenuView,
    GoogleSheetsSyncAllView,
    AppsScriptPingView,
    DirectCSVExportView,
    DirectExcelExportView
)

urlpatterns = [
    path('integrations/sheets/status/', GoogleSheetsStatusView.as_view(), name='sheets-status'),
    path('integrations/sheets/test-connection/', AppsScriptPingView.as_view(), name='sheets-test-connection'),
    path('integrations/sheets/sync/sales/', GoogleSheetsSyncSalesView.as_view(), name='sheets-sync-sales'),
    path('integrations/sheets/sync/expenses/', GoogleSheetsSyncExpensesView.as_view(), name='sheets-sync-expenses'),
    path('integrations/sheets/sync/menu/', GoogleSheetsSyncMenuView.as_view(), name='sheets-sync-menu'),
    path('integrations/sheets/sync/all/', GoogleSheetsSyncAllView.as_view(), name='sheets-sync-all'),
    path('integrations/export/csv/', DirectCSVExportView.as_view(), name='direct-csv-export'),
    path('integrations/export/excel/', DirectExcelExportView.as_view(), name='direct-excel-export'),
]
